"""Reads `docker compose ps -a --format json`. Prints what isn't healthy, and exits 1 if anything."""
import json
import sys


def problem(service):
    name, state, health = service["Service"], service["State"], service.get("Health", "")
    if name == "migrate":  # One shot.
        return None if state == "exited" and service["ExitCode"] == 0 else f"{name} ({state})"
    # The backup service only counts as healthy after its first backup.
    if state == "running" and (health in ("", "healthy") or (name == "backup" and health == "starting")):
        return None
    return f"{name} ({health or state})"


if __name__ == "__main__":
    services = [json.loads(line) for line in sys.stdin if line.strip()]
    problems = [found for found in map(problem, services) if found]
    print(", ".join(problems) if services else "nothing is running")
    sys.exit(1 if problems or not services else 0)
