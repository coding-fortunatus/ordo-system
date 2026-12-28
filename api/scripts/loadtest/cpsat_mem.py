#!/usr/bin/env python
"""Peak memory of one CP-SAT timetable run, on a load-test school's data.

Builds the planner's inputs exactly as generate_timetable_task does, runs
generate_cpsat once in this process, and prints one JSON line: peak RSS
(sampled every 50 ms, so it includes the C++ solver), RSS after the call
returns, wall time and the plan's quality. Run each setting in its own
process so one run's heap doesn't hide the next one's:

    python scripts/loadtest/cpsat_mem.py lt-50k --workers 8   # LOADTEST_DB_NAME=... for another DB
"""
import argparse
import json
import os
import sys
import threading
import time
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "scripts.loadtest.settings")

import django  # noqa: E402

django.setup()

import contextlib  # noqa: E402
import io  # noqa: E402

import psutil  # noqa: E402
from django_tenants.utils import schema_context  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--time-limit", type=float, default=60)
    ap.add_argument("--spread", type=float, default=60)
    args, extra = ap.parse_known_args()
    kwargs = {}
    for item in extra:  # --key=value passed straight to generate_cpsat
        k, v = item.lstrip("-").split("=")
        kwargs[k.replace("-", "_")] = json.loads(v)

    from ems import seating_rules
    from ems.api.views.constraints import get_or_create_constraints
    from ems.models import Hall
    from ems.timetable_cpsat import generate_cpsat
    from ems.utils import (classify_courses, convert_hall_to_dict, courses_short_of_halls,
                           get_courses, get_halls, split_course)
    from tenancy.slugs import schema_name_for

    proc = psutil.Process()
    with schema_context(schema_name_for(args.slug)):
        c = get_or_create_constraints()
        excluded = set(c.excluded_weekdays or [])
        d, dates = date(2027, 1, 11), []
        while d <= date(2027, 1, 29):
            if d.weekday() not in excluded:
                dates.append(d)
            d += timedelta(days=1)
        courses = get_courses()
        halls = get_halls(pattern=c.seat_pattern)
        sizes = list(Hall.objects.open().values_list("rows", "columns", "layout"))
        courses, _ = classify_courses(
            courses, seating_rules.strict_limit(sizes), seating_rules.relaxed_limit(sizes)
        )
        am, pm = split_course(courses, class_period_overrides=c.class_period_overrides)
        open_halls = list(Hall.objects.open())

        def fit_check(period_courses):
            halls_now = convert_hall_to_dict(
                open_halls, safety_factor=float(c.pbe_hall_utilization),
                pattern=c.seat_pattern, course_limits=c.hall_course_limits,
            )
            return courses_short_of_halls(
                period_courses, halls_now, group_order=c.hall_group_order,
                small_course_threshold=c.small_course_threshold,
            )

        trace = []
        if os.environ.get("CPSAT_TRACE"):
            # RSS around each stage: the greedy warm start, each model build
            # and each solve. Printed with the result.
            from ortools.sat.python import cp_model

            import ems.timetable_cpsat as tc
            import ems.utils as eu

            def wrap(owner, name, label):
                fn = getattr(owner, name)

                def traced(*a, **k):
                    t = time.perf_counter()
                    rss0 = proc.memory_info().rss
                    out = fn(*a, **k)
                    trace.append({
                        "stage": label, "seconds": round(time.perf_counter() - t, 1),
                        "rss_before_mb": rss0 // 2**20,
                        "rss_after_mb": proc.memory_info().rss // 2**20,
                    })
                    return out
                setattr(owner, name, traced)

            wrap(eu, "generate", "greedy")
            wrap(cp_model.CpSolver, "solve", "solve")
            wrap(cp_model.CpSolver, "Solve", "solve")
            orig_model = cp_model.CpModel

            class TracedModel(orig_model):
                def __init__(self, *a, **k):
                    trace.append({"stage": "new model", "rss_mb": proc.memory_info().rss // 2**20})
                    super().__init__(*a, **k)
            tc.cp_model.CpModel = TracedModel

        before = proc.memory_info().rss
        peak = [before]
        stop = threading.Event()

        def sample():
            while not stop.is_set():
                peak[0] = max(peak[0], proc.memory_info().rss)
                stop.wait(0.05)

        t = threading.Thread(target=sample, daemon=True)
        t.start()
        t0 = time.perf_counter()
        with contextlib.redirect_stdout(io.StringIO()):
            summary = generate_cpsat(
                dates, am, pm, halls,
                autosplit_threshold=c.cbe_autosplit_threshold,
                fullday_threshold=c.cbe_fullday_threshold,
                daily_cap=c.cbe_daily_cap_per_period,
                pbe_utilization=float(c.pbe_hall_utilization),
                cbe_group_count=c.cbe_group_count,
                cbe_faculty_groups=c.cbe_faculty_groups or {},
                save=False, fit_check=fit_check,
                time_limit=args.time_limit, spread_time_limit=args.spread,
                workers=args.workers, **kwargs,
            )
        wall = time.perf_counter() - t0
        stop.set()
        t.join()
        schedules = summary.pop("schedules")
        after = proc.memory_info().rss

        # Back-to-back exam days per class, as the load test counts them.
        window = sorted({s["date"] for s in schedules})
        idx = {d: i for i, d in enumerate(window)}
        days = {}
        for s in schedules:
            for cls in s["course"]["classes"]:
                days.setdefault(cls["id"], set()).add(idx[s["date"]])
        b2b = sum(
            sum(1 for a, b in zip(sorted(v), sorted(v)[1:]) if b - a == 1) for v in days.values()
        )
        print(json.dumps({
            "slug": args.slug, "workers": args.workers, **kwargs,
            "peak_rss_mb": round(peak[0] / 2**20), "rss_after_mb": round(after / 2**20),
            "rss_before_mb": round(before / 2**20), "wall_s": round(wall, 1),
            "left_out": summary["am_skipped"] + summary["pm_skipped"],
            "back_to_back": b2b, "status": summary["solver_status"],
            "fit_rounds": summary["fit_rounds"], "timings": summary["timings"],
            **({"trace": trace} if trace else {}),
        }))


if __name__ == "__main__":
    main()
