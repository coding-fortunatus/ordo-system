#!/usr/bin/env python
"""Turn a multi_school.py results.json into report.md next to it.

    python scripts/loadtest/report.py [scripts/loadtest/out/results.json]
"""
import json
import sys
from pathlib import Path

PHASES = [
    ("1_admin_catalog", "Catalogue + faculties"),
    ("2_staff_accounts", "Staff accounts"),
    ("3_department_uploads", "Dept uploads"),
    ("5_timetable", "Timetable"),
    ("6_distribution", "Distribution"),
    ("7_allocation", "Allocation"),
]
LABELS = ["login", "create user", "upload courses", "upload class courses",
          "upload class students", "list", "start job", "poll job"]


def fmt_s(s):
    if s is None:
        return "–"
    return f"{s / 60:.1f} min" if s >= 120 else f"{s:.0f} s"


def main():
    path = Path(sys.argv[1] if len(sys.argv) > 1 else "scripts/loadtest/out/results.json")
    d = json.loads(path.read_text())
    schools = d["schools"]
    out = []
    w = out.append
    w(f"# Multi-school load test — {d['started']}\n")
    w(f"{len(schools)} schools ran at the same time on one machine "
      f"({d['machine']['cpus']} CPUs, {d['machine']['ram_gb']} GB RAM): Daphne (one process, "
      f"as in production) and one Celery worker with 4 processes. Wall time "
      f"**{fmt_s(d['wall_seconds'])}**{' — ABORTED by the memory guard' if d['aborted'] else ''}.\n")

    w("## School sizes\n")
    w("| School | Students | Faculties | Depts | Classes | Courses | Halls (seats) | Staff | Parallel uploaders | Exam sittings |")
    w("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for s in schools:
        c = s["counts"]
        w(f"| {s['slug']} | {c['students']:,} | {c['faculties']} | {c['departments']} | {c['classes']} | "
          f"{c['courses']:,} | {c['halls']} ({c['hall_seats']:,}) | {c['staff_accounts']} | "
          f"{c['concurrent_uploaders']} | {c['exam_sittings']:,} |")

    w("\n## Outcome\n")
    w("| School | Result | Upload total | Generation total | End to end | Students stored | Courses timetabled | Seats allocated / expected |")
    w("|---|---|---:|---:|---:|---:|---:|---:|")
    for s in schools:
        db = s.get("db", {})
        exp, got = db.get("pbe_seats_expected"), db.get("seats_allocated")
        seats = f"{got:,} / {exp:,} ({got / exp:.1%})" if exp else "–"
        res = "OK" if not s["error"] else "FAILED"
        w(f"| {s['slug']} | {res} | {fmt_s(s.get('upload_seconds'))} | {fmt_s(s.get('generation_seconds'))} | "
          f"{fmt_s(s['total_seconds'])} | {db.get('students_in_db', '–'):,} | {db.get('courses_timetabled', '–')} | {seats} |")
    for s in schools:
        if s["error"]:
            w(f"\n**{s['slug']} error:** `{s['error'][:600]}`")

    w("\n## Phase durations (wall clock, per school)\n")
    w("| School | " + " | ".join(n for _, n in PHASES) + " |")
    w("|---|" + "---:|" * len(PHASES))
    for s in schools:
        cells = []
        for key, _ in PHASES:
            ph = s["phases"].get(key)
            cells.append("–" if not ph else fmt_s(ph["seconds"]) + ("" if ph["ok"] else " ✗"))
        w(f"| {s['slug']} | " + " | ".join(cells) + " |")

    w("\n## Generation jobs\n")
    w("| School | Job | Status | Wall time | Message | Warnings |")
    w("|---|---|---|---:|---|---|")
    for s in schools:
        for name, j in s["jobs"].items():
            warn = "; ".join(j["warnings"]) or "–"
            w(f"| {s['slug']} | {name} | {j['status']} | {fmt_s(j['wall_seconds'])} | "
              f"{(j['message'] or j['error'] or '')[:120]} | {warn} |")

    w("\n## Request latency (all schools)\n")
    w("| Request | Count | p50 | p95 | max |")
    w("|---|---:|---:|---:|---:|")
    for label in LABELS:
        r = d["requests"].get(f"ALL|{label}")
        if r:
            w(f"| {label} | {r['n']:,} | {r['p50']:.2f} s | {r['p95']:.2f} s | {r['max']:.2f} s |")
    w("\n### Student-list upload latency by school\n")
    w("| School | Count | p50 | p95 | max |")
    w("|---|---:|---:|---:|---:|")
    for s in schools:
        r = d["requests"].get(f"{s['slug']}|upload class students")
        if r:
            w(f"| {s['slug']} | {r['n']} | {r['p50']:.2f} s | {r['p95']:.2f} s | {r['max']:.2f} s |")
    if d["request_errors"]:
        w("\n### Request errors\n")
        for k, v in d["request_errors"].items():
            w(f"- `{k}`: {v}")

    p = d["resources_peak"]
    w("\n## Resources (peaks, sampled every 5 s)\n")
    w(f"- CPU: {p['cpu_pct']}% (load avg {p['load1']:.1f})")
    w(f"- Daphne RSS: {p['daphne_rss_mb']} MB")
    w(f"- Celery worker total RSS: {p['celery_rss_mb']} MB; largest single process {p['celery_max_proc_mb']} MB")
    w(f"- Postgres RSS (all backends): {p['postgres_rss_mb']} MB; connections {p['pg_connections']} "
      f"({p['pg_active']} active)")
    w(f"- Lowest available memory: {p['mem_available_mb_min']} MB; swap used {p['swap_used_mb']} MB")

    (path.parent / "report.md").write_text("\n".join(out) + "\n")
    print(path.parent / "report.md")


if __name__ == "__main__":
    main()
