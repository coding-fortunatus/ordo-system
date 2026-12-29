#!/usr/bin/env python
"""Multi-school load test: several schools of different sizes upload their
data and generate (timetable -> distribution -> seat allocation) at the same
time, through the real HTTP API and Celery workers.

Steps (run from the repo root, with the stack from stack.sh running):

    python scripts/loadtest/multi_school.py setup   --sizes 20000,50000,70000,100000
    python scripts/loadtest/multi_school.py run     --sizes 20000,50000,70000,100000
    python scripts/loadtest/multi_school.py cleanup

``setup`` creates one school per size (slug ``lt-<n>k``) on an unlimited
"loadtest" plan, with its schema, settings and a super admin. ``run`` then
drives every school at once, the way a school's staff would:

  1. the admin logs in, uploads the department, hall and course catalogues,
     creates faculties and the staff accounts;
  2. department officers (several at once per school) log in and upload
     their department's classes, each class's courses and student list;
  3. the admin sets the constraints and generates the timetable, then
     distribution, then seat allocation, polling each job.

Everything scales with the student count: departments (~600 students
each, 4 classes), courses (12 per department level + 10 CBE general
courses), halls (about 0.75 seats per student; checkerboard seating uses ~45% of them per period), staff (one officer per
department, one per faculty, plus data officers and exam committee) and
the number of officers uploading at the same time.

Each request's latency, each phase's duration, the jobs' outcomes, process
memory and Postgres connections are written to the output directory as
results.json and report.md.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import math
import os
import random
import statistics
import sys
import threading
import time
import traceback
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "scripts.loadtest.settings")

import django  # noqa: E402

django.setup()

import httpx  # noqa: E402
import logging  # noqa: E402

logging.getLogger("httpx").setLevel(logging.WARNING)
import psutil  # noqa: E402
from django.db import connection  # noqa: E402
from django_tenants.utils import schema_context  # noqa: E402

PASSWORD = "LoadTest-Pass-2026!"
SLUG_PREFIX = "lt-"
LEVELS = ["ND1", "ND2", "HND1", "HND2"]
GENERAL_COURSES = [f"GNS {n}" for n in (101, 102, 111, 121, 201, 202, 301, 302, 401, 402)]
EXAM_START, EXAM_END = "2027-01-11", "2027-01-29"  # Mon..Fri, 3 weeks, 15 days
FIRST = ["Adebayo", "Chioma", "Tunde", "Ngozi", "Emeka", "Aisha", "Femi", "Kemi",
         "Obinna", "Zainab", "Seun", "Halima", "Uche", "Bisi", "Yusuf", "Amaka"]
LAST = ["Adeyemi", "Okafor", "Eze", "Bello", "Okonkwo", "Ibrahim", "Ojo", "Lawal",
        "Nwosu", "Sani", "Adeleke", "Hassan", "Okeke", "Salami", "Yusuf", "Obi"]


# ---------------------------------------------------------------------------
# School profiles and data
# ---------------------------------------------------------------------------


@dataclass
class Profile:
    students: int
    slug: str
    departments: int
    faculties: int
    halls_seat_target: int
    concurrency: int
    data_officers: int
    exam_committee: int

    @property
    def host(self):
        return f"{self.slug}.localhost"

    @property
    def admin_email(self):
        return f"admin@{self.slug}.test"


def profile_for(n: int) -> Profile:
    departments = max(4, round(n / 600))
    return Profile(
        students=n,
        slug=f"{SLUG_PREFIX}{n // 1000}k",
        departments=departments,
        faculties=max(2, math.ceil(departments / 9)),
        halls_seat_target=int(n * 0.75),
        concurrency=max(2, min(10, round(n / 10_000))),
        data_officers=max(2, n // 25_000 + 1),
        exam_committee=max(2, n // 30_000 + 1),
    )


def _csv(header, rows) -> bytes:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(header)
    w.writerows(rows)
    return buf.getvalue().encode()


@dataclass
class SchoolData:
    profile: Profile
    departments: list  # [(code, name, faculty_code)]
    faculties: list  # [(code, name)]
    departments_csv: bytes
    halls_csv: bytes
    courses_csv: bytes
    classes_csv: dict  # dept code -> bytes
    class_courses_csv: dict  # (dept, level) -> bytes
    class_students_csv: dict  # (dept, level) -> bytes
    counts: dict


def build_data(p: Profile, seed: int) -> SchoolData:
    rnd = random.Random(f"{seed}-{p.students}")
    faculties = [(f"F{i:02d}", f"Faculty {i:02d}") for i in range(1, p.faculties + 1)]
    departments = [
        (f"D{i:03d}", f"Department {i:03d}", faculties[(i - 1) % len(faculties)][0])
        for i in range(1, p.departments + 1)
    ]

    # Halls: rectangles of 10-20 rows x 10-25 columns up to the seat target.
    halls, seats, i = [], 0, 0
    while seats < p.halls_seat_target:
        i += 1
        rows, cols = rnd.randint(10, 20), rnd.randint(10, 25)
        halls.append((f"Hall {i:03d}", rows * cols, rows, cols))
        seats += rows * cols

    courses = [(c, f"General Studies {c[-3:]}", "CBE") for c in GENERAL_COURSES]
    pools = {}
    for code, name, _ in departments:
        for lvl_i, lvl in enumerate(LEVELS, start=1):
            pool = [f"{code} {lvl_i}{n:02d}" for n in range(1, 13)]
            pools[(code, lvl)] = pool
            courses += [(c, f"{name} course {c[-3:]}", "PBE") for c in pool]

    # Class sizes: random weights normalised to exactly p.students.
    keys = [(d[0], lvl) for d in departments for lvl in LEVELS]
    weights = [rnd.uniform(0.6, 1.4) for _ in keys]
    total_w = sum(weights)
    sizes = [max(1, int(p.students * w / total_w)) for w in weights]
    for k in range(p.students - sum(sizes)):
        sizes[k % len(sizes)] += 1

    classes_csv = {d[0]: _csv(["Name"], [[lvl] for lvl in LEVELS]) for d in departments}
    class_courses, class_students = {}, {}
    sittings = 0
    for (dept, lvl), size in zip(keys, sizes):
        chosen = rnd.sample(pools[(dept, lvl)], rnd.randint(7, 11))
        chosen += rnd.sample(GENERAL_COURSES, rnd.randint(1, 2))
        sittings += size * len(chosen)
        class_courses[(dept, lvl)] = _csv(["COURSE CODE"], [[c] for c in chosen])
        lvl_i = LEVELS.index(lvl) + 1
        rows = []
        for seq in range(1, size + 1):
            f, l = rnd.choice(FIRST), rnd.choice(LAST)
            rows.append([
                f"{dept}/{lvl_i}/{seq:05d}", f, l,
                f"{f.lower()}.{l.lower()}.{dept.lower()}{lvl_i}{seq}@st.test",
                "080" + "".join(rnd.choices("0123456789", k=8)),
            ])
        class_students[(dept, lvl)] = _csv(
            ["MATRIC NUMBER", "FIRSTNAME", "LASTNAME", "EMAIL", "PHONE NUMBER"], rows
        )

    staff = p.departments + p.faculties + p.data_officers + p.exam_committee
    return SchoolData(
        profile=p,
        departments=departments,
        faculties=faculties,
        departments_csv=_csv(["Name", "Code"], [[n, c] for c, n, _ in departments]),
        halls_csv=_csv(["EXAM VENUE", "CAPACITY", "ROWS", "COLS"], halls),
        courses_csv=_csv(["COURSE CODE", "COURSE TITLE", "EXAM TYPE"], courses),
        classes_csv=classes_csv,
        class_courses_csv=class_courses,
        class_students_csv=class_students,
        counts={
            "students": p.students,
            "faculties": len(faculties),
            "departments": len(departments),
            "classes": len(keys),
            "courses": len(courses),
            "halls": len(halls),
            "hall_seats": seats,
            "staff_accounts": staff + 1,
            "concurrent_uploaders": p.concurrency,
            "exam_sittings": sittings,
            "student_csv_bytes": sum(len(b) for b in class_students.values()),
        },
    )


# ---------------------------------------------------------------------------
# setup / cleanup (ORM)
# ---------------------------------------------------------------------------


def cmd_setup(args):
    from ems.models import SystemSettings, User
    from tenancy.features import KEYS
    from tenancy.models import Domain, Plan, School
    from tenancy.slugs import schema_name_for

    plan, _ = Plan.objects.get_or_create(
        code="loadtest",
        defaults={"name": "Load test (unlimited)", "features": sorted(KEYS)},
    )
    for n in args.sizes:
        p = profile_for(n)
        if School.objects.filter(slug=p.slug).exists():
            print(f"{p.slug}: exists, skipping (run cleanup to recreate)")
            continue
        t0 = time.perf_counter()
        school = School.objects.create(
            slug=p.slug,
            name=f"Load Test School {n // 1000}k",
            schema_name=schema_name_for(p.slug),
            status=School.Status.ACTIVE,
            was_ever_active=True,
            plan=plan,
            first_admin_name="Load Admin",
            first_admin_email=p.admin_email,
        )
        if args.engine:
            # Only on code that has School.timetable_engine (CP-SAT branch).
            if not hasattr(school, "timetable_engine"):
                raise SystemExit("--engine needs the CP-SAT branch (School.timetable_engine)")
            school.timetable_engine = args.engine
            school.save(update_fields=["timetable_engine"])
        Domain.objects.create(domain=p.host, tenant=school, is_primary=True)
        school.create_schema(check_if_exists=True, verbosity=0)
        with schema_context(school.schema_name):
            SystemSettings.objects.create(
                institution_name=school.name,
                session="2026/2027",
                semester="1st Semester",
            )
            User.objects.create_user(
                p.admin_email, PASSWORD, role=User.Role.SUPER_ADMIN,
                is_staff=True, first_name="Load", last_name="Admin",
            )
        print(f"{p.slug}: schema ready in {time.perf_counter() - t0:.1f}s"
              f"{f' (engine {args.engine})' if args.engine else ''}")


def cmd_cleanup(args):
    from tenancy.models import Domain, Plan, School

    for school in School.objects.filter(slug__startswith=SLUG_PREFIX):
        print(f"dropping {school.schema_name}")
        school.drop_schema()
        Domain.objects.filter(tenant=school).delete()
        # A plain queryset delete: TenantMixin.delete would try the schema again.
        School.objects.filter(pk=school.pk).delete()
    Plan.objects.filter(code="loadtest", schools__isnull=True).delete()
    print("cleanup done")


# ---------------------------------------------------------------------------
# run (HTTP)
# ---------------------------------------------------------------------------


class Aborted(Exception):
    pass


class ApiError(Exception):
    pass


class Recorder:
    def __init__(self):
        self.lock = threading.Lock()
        self.requests = []  # (school, label, seconds, status, t_offset)
        self.t0 = time.time()

    def add(self, school, label, dt, status_code):
        with self.lock:
            self.requests.append((school, label, dt, status_code, time.time() - self.t0))


ABORT = threading.Event()


class Api:
    def __init__(self, base, p: Profile, rec: Recorder):
        self.p, self.rec = p, rec
        self.c = httpx.Client(
            base_url=base, headers={"Host": p.host}, timeout=httpx.Timeout(900.0)
        )

    def req(self, method, path, label, ok=(200, 201, 202), **kw):
        if ABORT.is_set():
            raise Aborted("run aborted")
        t = time.perf_counter()
        try:
            r = self.c.request(method, path, **kw)
        except httpx.HTTPError as exc:
            self.rec.add(self.p.slug, label, time.perf_counter() - t, f"EXC {type(exc).__name__}")
            raise ApiError(f"{label}: {type(exc).__name__}: {exc}") from exc
        self.rec.add(self.p.slug, label, time.perf_counter() - t, r.status_code)
        if r.status_code not in ok:
            raise ApiError(f"{label}: HTTP {r.status_code}: {r.text[:600]}")
        return r

    def login(self, email):
        r = self.req("POST", "/api/auth/login/", "login", json={"email": email, "password": PASSWORD})
        self.c.headers["Authorization"] = f"Token {r.json()['token']}"

    def upload(self, path, label, content, filename="data.csv", data=None):
        return self.req("POST", path, label, files={"file": (filename, content, "text/csv")}, data=data or {})

    def close(self):
        self.c.close()


def _phase(result, name):
    class _P:
        def __enter__(self):
            self.t = time.time()
            print(f"[{result['slug']}] {name} ...", flush=True)

        def __exit__(self, et, ev, tb):
            dt = time.time() - self.t
            result["phases"][name] = {"seconds": round(dt, 1), "ok": et is None}
            print(f"[{result['slug']}] {name} {'done' if et is None else 'FAILED'} in {dt:.1f}s", flush=True)
            return False

    return _P()


def wait_job(api: Api, job_id, result, name, timeout):
    t0, last = time.time(), None
    while True:
        if time.time() - t0 > timeout:
            raise ApiError(f"{name}: job {job_id} still not done after {timeout}s")
        j = api.req("GET", f"/api/jobs/{job_id}/", "poll job").json()
        state = (j["status"], j.get("progress"))
        if state != last:
            print(f"[{api.p.slug}] {name}: {j['status']} {j.get('progress')}%", flush=True)
            last = state
        if j["status"] in ("success", "failed"):
            rd = j.get("result_data") or {}
            result["jobs"][name] = {
                "status": j["status"],
                "wall_seconds": round(time.time() - t0, 1),
                "started_at": j.get("started_at"),
                "completed_at": j.get("completed_at"),
                "error": j.get("error_message") or rd.get("error"),
                "message": rd.get("message"),
                "warnings": [w.get("title") for w in rd.get("warnings", []) if isinstance(w, dict)],
                "summary": {k: v for k, v in rd.items() if isinstance(v, (int, float, str)) and k not in ("traceback",)},
                "solver_timings": rd.get("solver_timings"),
            }
            if j["status"] == "failed":
                raise ApiError(f"{name} failed: {j.get('error_message') or rd.get('error')}")
            return j
        time.sleep(3)


def run_school(base, data: SchoolData, rec: Recorder, start_barrier, job_timeout):
    p = data.profile
    result = {"slug": p.slug, "students": p.students, "counts": data.counts,
              "phases": {}, "jobs": {}, "error": None}
    start_barrier.wait()
    t_start = time.time()
    admin = Api(base, p, rec)
    try:
        with _phase(result, "1_admin_catalog"):
            admin.login(p.admin_email)
            admin.upload("/api/uploads/departments/", "upload departments", data.departments_csv)
            admin.upload("/api/uploads/halls/", "upload halls", data.halls_csv)
            admin.upload("/api/uploads/courses/", "upload courses", data.courses_csv)
            depts = admin.req("GET", "/api/departments/?all=true", "list").json()
            dept_ids = {d["slug"]: d["id"] for d in depts}
            for code, name in data.faculties:
                ids = [dept_ids[d] for d, _, f in data.departments if f == code]
                admin.req("POST", "/api/faculties/", "create faculty",
                          json={"name": name, "slug": code, "department_ids": ids})

        with _phase(result, "2_staff_accounts"):
            people = [(f"officer.{d.lower()}@{p.slug}.test", None, dept_ids[d]) for d, _, _ in data.departments]
            people += [(f"fo{i}@{p.slug}.test", "FO", None) for i in range(p.faculties)]
            people += [(f"do{i}@{p.slug}.test", "DO", None) for i in range(p.data_officers)]
            people += [(f"ecm{i}@{p.slug}.test", "ECM", None) for i in range(p.exam_committee)]

            def make_user(person):
                email, role, dept = person
                body = {"email": email, "password": PASSWORD, "first_name": "Staff",
                        "last_name": email.split("@")[0][:30]}
                if role:
                    body["role"] = role
                if dept:
                    body["department_id"] = dept
                admin.req("POST", "/api/users/", "create user", json=body)

            # The admin's single session is shared by a few threads, like
            # several browser tabs.
            with ThreadPoolExecutor(min(4, p.concurrency)) as pool:
                list(pool.map(make_user, people))

        with _phase(result, "3_department_uploads"):
            def officer_upload(dept):
                api = Api(base, p, rec)
                try:
                    api.login(f"officer.{dept.lower()}@{p.slug}.test")
                    api.upload(f"/api/uploads/classes/{dept}/", "upload classes", data.classes_csv[dept])
                    classes = api.req("GET", f"/api/classes/?department={dept}&all=true", "list").json()
                    for cls in classes:
                        key = (dept, cls["name"])
                        api.upload(f"/api/uploads/class-courses/{cls['id']}/", "upload class courses",
                                   data.class_courses_csv[key])
                        api.upload(f"/api/uploads/class-students/{cls['id']}/", "upload class students",
                                   data.class_students_csv[key])
                finally:
                    api.close()

            with ThreadPoolExecutor(p.concurrency) as pool:
                for f in [pool.submit(officer_upload, d) for d, _, _ in data.departments]:
                    f.result()

        result["upload_seconds"] = round(time.time() - t_start, 1)

        with _phase(result, "4_constraints"):
            scale = max(1.0, p.students / 20_000)
            admin.req("PATCH", "/api/system/constraints/", "constraints", json={
                "excluded_weekdays": [5, 6],
                "cbe_group_count": 2,
                # Second-year classes sit in the afternoon; without this every
                # paper exam lands in the morning slot.
                "class_period_overrides": {"ND1": "AM", "HND1": "AM", "ND2": "PM", "HND2": "PM"},
                "cbe_faculty_groups": {code: 1 + i % 2 for i, (code, _) in enumerate(data.faculties)},
                # A bigger school runs more CBT centres: caps scale with size.
                "cbe_autosplit_threshold": int(9000 * scale),
                "cbe_fullday_threshold": int(4500 * scale),
                "cbe_daily_cap_per_period": int(4500 * scale),
            })

        t_gen = time.time()
        with _phase(result, "5_timetable"):
            r = admin.req("POST", "/api/timetable/generate/", "start job",
                          json={"start_date": EXAM_START, "end_date": EXAM_END})
            wait_job(admin, r.json()["job_id"], result, "timetable", job_timeout)
        with _phase(result, "6_distribution"):
            r = admin.req("POST", "/api/distribution/generate-all/", "start job", json={})
            wait_job(admin, r.json()["job_id"], result, "distribution_all", job_timeout)
        with _phase(result, "7_allocation"):
            r = admin.req("POST", "/api/allocation/generate-all/", "start job", json={})
            wait_job(admin, r.json()["job_id"], result, "allocation_all", job_timeout)
        result["generation_seconds"] = round(time.time() - t_gen, 1)
    except Exception as exc:  # noqa: BLE001 - every failure is a result
        result["error"] = str(exc)[:2000]
        if not isinstance(exc, (ApiError, Aborted)):
            result["traceback"] = traceback.format_exc()
        print(f"[{p.slug}] ERROR: {str(exc)[:400]}", flush=True)
    finally:
        admin.close()
        result["total_seconds"] = round(time.time() - t_start, 1)
    return result


def _proc_tree_rss(pid_file: Path):
    try:
        root = psutil.Process(int(pid_file.read_text()))
        procs = [root] + root.children(recursive=True)
        return sum(pr.memory_info().rss for pr in procs), max(
            (pr.memory_info().rss for pr in procs), default=0
        )
    except (FileNotFoundError, ValueError, psutil.Error):
        return 0, 0


def sampler(out_dir: Path, samples: list, stop: threading.Event, min_avail_mb: int):
    t0 = time.time()
    while not stop.is_set():
        vm, sw = psutil.virtual_memory(), psutil.swap_memory()
        daphne_rss, _ = _proc_tree_rss(out_dir / "daphne.pid")
        celery_rss, celery_max = _proc_tree_rss(out_dir / "celery.pid")
        pg_rss = sum(
            pr.info["memory_info"].rss
            for pr in psutil.process_iter(["name", "memory_info"])
            if pr.info["name"] and pr.info["name"].startswith("postgres") and pr.info["memory_info"]
        )
        try:
            with connection.cursor() as cur:
                cur.execute(
                    "SELECT count(*), count(*) FILTER (WHERE state = 'active') "
                    "FROM pg_stat_activity WHERE datname = current_database()"
                )
                pg_conns, pg_active = cur.fetchone()
        except Exception:  # noqa: BLE001
            pg_conns = pg_active = None
        samples.append({
            "t": round(time.time() - t0, 1),
            "cpu_pct": psutil.cpu_percent(),
            "load1": os.getloadavg()[0],
            "mem_available_mb": vm.available // 2**20,
            "swap_used_mb": sw.used // 2**20,
            "daphne_rss_mb": daphne_rss // 2**20,
            "celery_rss_mb": celery_rss // 2**20,
            "celery_max_proc_mb": celery_max // 2**20,
            "postgres_rss_mb": pg_rss // 2**20,
            "pg_connections": pg_conns,
            "pg_active": pg_active,
        })
        if vm.available // 2**20 < min_avail_mb and sw.percent > 90:
            print(f"!!! memory guard: {vm.available // 2**20} MB available, swap "
                  f"{sw.percent}% -> aborting and stopping the test stack", flush=True)
            ABORT.set()
            os.system(f"{ROOT}/scripts/loadtest/stack.sh stop {out_dir} >/dev/null 2>&1")
            break
        stop.wait(5)


def db_outcome(slug):
    from ems.models import (BackgroundJob, Class, Distribution, SeatArrangement,
                            Student, TimeTable, User)
    from tenancy.slugs import schema_name_for

    with schema_context(schema_name_for(slug)):
        tt = TimeTable.objects.all()
        pbe_rows = tt.filter(course__exam_type="PBE").select_related("class_obj")
        counts = Class.objects.all().student_count_map()
        expected_seats = sum(counts.get(r.class_obj_id, 0) for r in pbe_rows)
        jobs = [
            {"type": j.job_type, "status": j.status,
             "run_seconds": round((j.completed_at - j.started_at).total_seconds(), 1)
             if j.completed_at and j.started_at else None}
            for j in BackgroundJob.objects.order_by("started_at")
        ]
        # Spread: exam days next to each other in the exam window (Fri->Mon
        # counts, as in the CP-SAT objective), per class.
        window = sorted({d for d in tt.values_list("date", flat=True)})
        index = {d: i for i, d in enumerate(window)}
        days_by_class = defaultdict(set)
        for cid, d in tt.values_list("class_obj_id", "date"):
            days_by_class[cid].add(index[d])
        b2b, worst_run, with_b2b = 0, 0, 0
        for days in days_by_class.values():
            ds = sorted(days)
            pairs = sum(1 for a, b in zip(ds, ds[1:]) if b - a == 1)
            b2b += pairs
            with_b2b += pairs > 0
            run = best = 1
            for a, b in zip(ds, ds[1:]):
                run = run + 1 if b - a == 1 else 1
                best = max(best, run)
            worst_run = max(worst_run, best if ds else 0)
        n_classes = len(days_by_class) or 1
        return {
            "back_to_back_pairs": b2b,
            "back_to_back_per_class": round(b2b / n_classes, 2),
            "classes_with_back_to_back_pct": round(100 * with_b2b / n_classes, 1),
            "longest_consecutive_exam_days": worst_run,
            "students_in_db": Student.objects.count(),
            "staff_users": User.objects.count(),
            "timetable_rows": tt.count(),
            "slots": tt.values("date", "period").distinct().count(),
            "courses_timetabled": tt.values("course").distinct().count(),
            "distribution_rows": Distribution.objects.count(),
            "pbe_seats_expected": expected_seats,
            "seats_allocated": SeatArrangement.objects.filter(student__isnull=False).count(),
            "jobs_db": jobs,
        }


def pct(values, q):
    if not values:
        return None
    s = sorted(values)
    return s[min(len(s) - 1, int(math.ceil(q * len(s))) - 1)]


def summarise_requests(rec: Recorder):
    by = defaultdict(list)
    errors = defaultdict(int)
    for school, label, dt, code, _ in rec.requests:
        by[(school, label)].append(dt)
        by[("ALL", label)].append(dt)
        if not (isinstance(code, int) and code < 400):
            errors[(school, label, str(code))] += 1
    stats = {
        f"{s}|{l}": {
            "n": len(v), "p50": round(statistics.median(v), 3), "p95": round(pct(v, 0.95), 3),
            "max": round(max(v), 3), "total_s": round(sum(v), 1),
        }
        for (s, l), v in sorted(by.items())
    }
    return stats, {"|".join(k): v for k, v in errors.items()}


def cmd_run(args):
    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    profiles = [profile_for(n) for n in args.sizes]

    print("building data ...", flush=True)
    datas = [build_data(p, args.seed) for p in profiles]
    for d in datas:
        print(f"  {d.profile.slug}: {d.counts}", flush=True)

    rec = Recorder()
    samples, stop = [], threading.Event()
    sam = threading.Thread(target=sampler, args=(out_dir, samples, stop, args.min_avail_mb), daemon=True)
    sam.start()

    barrier = threading.Barrier(len(datas))
    t0 = time.time()
    with ThreadPoolExecutor(len(datas)) as pool:
        futures = [pool.submit(run_school, args.base, d, rec, barrier, args.job_timeout) for d in datas]
        results = [f.result() for f in futures]
    wall = time.time() - t0
    stop.set()
    sam.join(timeout=10)

    for r in results:
        try:
            r["db"] = db_outcome(r["slug"])
        except Exception as exc:  # noqa: BLE001
            r["db"] = {"error": str(exc)}

    req_stats, req_errors = summarise_requests(rec)
    peak = {k: max((s[k] for s in samples if s.get(k) is not None), default=None)
            for k in ("cpu_pct", "load1", "daphne_rss_mb", "celery_rss_mb", "celery_max_proc_mb",
                      "postgres_rss_mb", "pg_connections", "pg_active", "swap_used_mb")}
    peak["mem_available_mb_min"] = min((s["mem_available_mb"] for s in samples), default=None)
    out = {
        "started": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(t0)),
        "wall_seconds": round(wall, 1),
        "aborted": ABORT.is_set(),
        "machine": {"cpus": os.cpu_count(), "ram_gb": round(psutil.virtual_memory().total / 2**30, 1)},
        "profiles": [asdict(p) for p in profiles],
        "schools": results,
        "requests": req_stats,
        "request_errors": req_errors,
        "resources_peak": peak,
        "samples": samples,
    }
    (out_dir / "results.json").write_text(json.dumps(out, indent=2, default=str))
    print(f"\nwrote {out_dir / 'results.json'} (wall {wall:.0f}s)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", choices=["setup", "run", "cleanup"])
    ap.add_argument("--sizes", default="20000,50000,70000,100000",
                    type=lambda s: [int(x) for x in s.split(",") if x])
    ap.add_argument("--base", default="http://127.0.0.1:8100")
    ap.add_argument("--out", default=str(ROOT / "scripts/loadtest/out"))
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--engine", choices=["greedy", "cpsat"],
                    help="setup: the schools' timetable engine (CP-SAT branch only)")
    ap.add_argument("--job-timeout", type=int, default=45 * 60)
    ap.add_argument("--min-avail-mb", type=int, default=250,
                    help="abort when available memory drops below this and swap is >90%% full")
    args = ap.parse_args()
    {"setup": cmd_setup, "run": cmd_run, "cleanup": cmd_cleanup}[args.command](args)


if __name__ == "__main__":
    main()
