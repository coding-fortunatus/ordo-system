"""Did GitHub's checks pass? Reads commits from stdin, newest first.

Exits 0 when they all passed, 2 while some are missing or running, 1 when one
failed. Tests only run for commits that touch their app, so for each check the
newest result among the commits not deployed yet counts.
"""
import json
import sys
import urllib.error
import urllib.request

WAIT = 2


def check_runs(repo, sha):
    url = f"https://api.github.com/repos/{repo}/commits/{sha}/check-runs?per_page=100"
    request = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(request, timeout=20) as response:
        return json.load(response)["check_runs"]


def verdict(runs_by_commit):
    """``runs_by_commit``: each commit's check runs, newest commit first."""
    # The images are built for every commit. Before they show up, GitHub hasn't started.
    if not any(run["name"].startswith("build-and-push") for run in runs_by_commit[0]):
        return WAIT
    latest = {}
    for runs in runs_by_commit:
        found = {}
        for run in runs:
            # Cancelled by a newer push: says nothing either way.
            if run["conclusion"] != "cancelled" and run["id"] > found.get(run["name"], {"id": 0})["id"]:
                found[run["name"]] = run
        latest = {**found, **latest}
    if any(run["status"] == "completed" and run["conclusion"] not in ("success", "skipped", "neutral")
           for run in latest.values()):
        return 1
    return 0 if all(run["status"] == "completed" for run in latest.values()) else WAIT


if __name__ == "__main__":
    try:
        sys.exit(verdict([check_runs(sys.argv[1], sha) for sha in sys.stdin.read().split()]))
    except (urllib.error.URLError, TimeoutError) as error:
        print(f"GitHub's checks can't be read: {error}")
        sys.exit(WAIT)
