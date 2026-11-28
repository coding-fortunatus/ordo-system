#!/usr/bin/env python
"""Compare two multi_school.py runs (e.g. greedy vs CP-SAT) side by side.

    python scripts/loadtest/compare.py A/results.json B/results.json [--labels greedy,cpsat] [--out compare.md]
"""
import argparse
import json
from pathlib import Path


def fmt_s(s):
    if s is None:
        return "–"
    return f"{s / 60:.1f} min" if s >= 120 else f"{s:.0f} s"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("a")
    ap.add_argument("b")
    ap.add_argument("--labels", default="A,B")
    ap.add_argument("--out")
    args = ap.parse_args()
    la, lb = args.labels.split(",")
    runs = {la: json.loads(Path(args.a).read_text()), lb: json.loads(Path(args.b).read_text())}
    by_school = {}
    for label, d in runs.items():
        for s in d["schools"]:
            by_school.setdefault(s["slug"], {})[label] = s

    out = []
    w = out.append
    w(f"# {la} vs {lb}\n")
    w(f"| | {la} | {lb} |\n|---|---:|---:|")
    w(f"| Wall time, all schools | {fmt_s(runs[la]['wall_seconds'])} | {fmt_s(runs[lb]['wall_seconds'])} |")
    for key, name in [("cpu_pct", "Peak CPU %"), ("load1", "Peak load avg"),
                      ("celery_rss_mb", "Peak Celery RSS (MB)"), ("celery_max_proc_mb", "Largest Celery process (MB)"),
                      ("mem_available_mb_min", "Lowest free memory (MB)")]:
        va, vb = runs[la]["resources_peak"][key], runs[lb]["resources_peak"][key]
        fa = f"{va:.1f}" if isinstance(va, float) else va
        fb = f"{vb:.1f}" if isinstance(vb, float) else vb
        w(f"| {name} | {fa} | {fb} |")

    w("\n## Timetable, per school\n")
    w(f"| School | Engine | Timetable job | Courses left out | Courses timetabled | Back-to-back days (total / per class) | Classes with any | Longest run of exam days | Solver status |")
    w("|---|---|---:|---:|---:|---:|---:|---:|---|")
    for slug, per in by_school.items():
        for label in (la, lb):
            s = per.get(label)
            if not s:
                continue
            j = s["jobs"].get("timetable", {})
            summ = j.get("summary", {})
            db = s.get("db", {})
            left = (summ.get("am_skipped", 0) or 0) + (summ.get("pm_skipped", 0) or 0)
            w(f"| {slug} | {summ.get('engine', label)} | {fmt_s(j.get('wall_seconds'))} {'' if j.get('status') == 'success' else '✗ ' + str(j.get('status'))} | "
              f"{left} | {db.get('courses_timetabled', '–')} | {db.get('back_to_back_pairs', '–')} / {db.get('back_to_back_per_class', '–')} | "
              f"{db.get('classes_with_back_to_back_pct', '–')}% | {db.get('longest_consecutive_exam_days', '–')} | {summ.get('solver_status') or '–'} |")

    w("\n## End to end, per school\n")
    w(f"| School | Engine | Uploads | Timetable | Distribution | Allocation | Total | Seats allocated / expected | Result |")
    w("|---|---|---:|---:|---:|---:|---:|---:|---|")
    for slug, per in by_school.items():
        for label in (la, lb):
            s = per.get(label)
            if not s:
                continue
            ph = s["phases"]
            db = s.get("db", {})
            exp, got = db.get("pbe_seats_expected"), db.get("seats_allocated")
            seats = f"{got:,} / {exp:,}" if exp else "–"
            w(f"| {slug} | {label} | {fmt_s(s.get('upload_seconds'))} | {fmt_s(ph.get('5_timetable', {}).get('seconds'))} | "
              f"{fmt_s(ph.get('6_distribution', {}).get('seconds'))} | {fmt_s(ph.get('7_allocation', {}).get('seconds'))} | "
              f"{fmt_s(s['total_seconds'])} | {seats} | {'OK' if not s['error'] else 'FAILED: ' + s['error'][:150]} |")

    timings = [(slug, label, per[label]["jobs"].get("timetable", {}).get("solver_timings"))
               for slug, per in by_school.items() for label in (la, lb) if label in per]
    timings = [t for t in timings if t[2]]
    if timings:
        w("\n## CP-SAT solver time split (seconds)\n")
        keys = sorted({k for _, _, t in timings for k in t})
        w("| School | " + " | ".join(keys) + " |")
        w("|---|" + "---:|" * len(keys))
        for slug, _, t in timings:
            w(f"| {slug} | " + " | ".join(f"{t.get(k, 0):.1f}" for k in keys) + " |")

    text = "\n".join(out) + "\n"
    if args.out:
        Path(args.out).write_text(text)
    print(text)


if __name__ == "__main__":
    main()
