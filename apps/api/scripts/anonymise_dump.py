"""Replace the personal details in a pg_dump file with made up ones.

Reads and writes plain SQL dumps, so no database is needed. Every row and id
stays, so the links between students, classes, courses, halls and seats are
unchanged, and so is everything the benchmarks read.

    python scripts/anonymise_dump.py raw.sql scripts/data/ordo.sql

Run it on any new dump before committing it. A table this script doesn't know
stops it: decide whether the table holds personal details, then add it below.
"""
import argparse
import hashlib
import re
from pathlib import Path

NULL = "\\N"
FIRST = ("Ada Ben Cara Dan Ella Femi Grace Hugo Ife Jide Kemi Liam Mina Noah Ola Pia "
         "Remi Sade Tobi Uche Vera Wale Yemi Zara").split()
LAST = ("Adams Bello Cole Dada Eze Ford Grant Hassan Ibe James King Lawal Moses Nwosu "
        "Okoro Peters Quinn Rowe Sani Thomas Udo Vaughan West Young").split()

# Nothing personal: copied as they are.
KEEP = {
    "auth_group", "auth_group_permissions", "auth_permission", "django_content_type",
    "django_migrations", "django_celery_results_chordcounter", "ems_class",
    "ems_class_courses", "ems_course", "ems_department", "ems_distribution",
    "ems_distribution_items", "ems_distributionitem", "ems_faculty",
    "ems_generationconstraints", "ems_hall", "ems_seatarrangement", "ems_timetable",
    "ems_user_groups", "ems_user_user_permissions",
}


def first(row):
    return FIRST[int(row["id"]) % len(FIRST)]


def last(row):
    return LAST[int(row["id"]) // len(FIRST) % len(LAST)]


def fake_key(row):
    """Stable and unique, and worth nothing: made from the user's id."""
    return hashlib.sha1(f"anonymised-{row['user_id']}".encode()).hexdigest()


# What each personal column becomes: a value, or a function of the row.
CHANGE = {
    "ems_student": {
        "first_name": first,
        "last_name": last,
        "matric_no": lambda r: f"{int(r['id']):010d}",
        "email": lambda r: f"student{r['id']}@example.com",
        "phone": lambda r: f"000{int(r['id']):08d}",
    },
    "ems_user": {
        # "!" is Django's unusable password.
        "password": "!anonymised",
        "email": lambda r: f"user{r['id']}@example.com",
        "first_name": first,
        "last_name": last,
    },
    "authtoken_token": {"key": fake_key},
    "ems_auditlog": {
        "user_email": lambda r: f"user{r['user_id']}@example.com" if r["user_id"] != NULL else "",
        "path": "/",
        "ip_address": lambda r: r["ip_address"] if r["ip_address"] == NULL else "127.0.0.1",
        "user_agent": "",
        "metadata": "{}",
    },
    "ems_backgroundjob": {"error_message": "", "result_data": "{}"},
    "ems_systemsettings": {"contact_email": "", "contact_phone": ""},
    "django_admin_log": {"object_repr": "object", "change_message": ""},
    "django_celery_results_taskresult": {
        "result": "null", "traceback": NULL, "meta": "{}", "task_args": NULL,
        "task_kwargs": NULL, "worker": NULL,
    },
    "django_celery_results_groupresult": {"result": NULL},
}
# Logins that would mean nothing once anonymised: emptied.
EMPTY = {"django_session"}

COPY = re.compile(r"COPY public\.(\w+) \((.*)\) FROM stdin;")


def anonymise(lines):
    table = columns = None
    for line in lines:
        if table is None:
            if line.startswith("INSERT INTO"):
                raise SystemExit("This dump uses INSERT. Make it with plain pg_dump (COPY).")
            if line.startswith("COPY "):
                match = COPY.match(line)
                if not match:
                    raise SystemExit(f"Can't read this line: {line.strip()[:80]}")
                table, columns = match[1], match[2].split(", ")
                if table not in KEEP and table not in CHANGE and table not in EMPTY:
                    raise SystemExit(f"Unknown table {table}: add it to anonymise_dump.py first.")
                missing = CHANGE.get(table, {}).keys() - set(columns)
                if missing:
                    raise SystemExit(f"{table} no longer has {', '.join(sorted(missing))}.")
            yield line
        elif line.startswith("\\."):
            table = None
            yield line
        elif table in KEEP:
            yield line
        elif table in CHANGE:
            row = dict(zip(columns, line.rstrip("\n").split("\t"), strict=True))
            new = {c: v(row) if callable(v) else v for c, v in CHANGE[table].items()}
            yield "\t".join({**row, **new}.values()) + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("source", type=Path)
    ap.add_argument("target", type=Path)
    args = ap.parse_args()
    if args.source.resolve() == args.target.resolve():
        raise SystemExit("Write to a different file than the one you read.")
    with args.source.open(encoding="utf-8") as src:
        done = list(anonymise(src))
    args.target.write_text("".join(done), encoding="utf-8")


if __name__ == "__main__":
    main()
