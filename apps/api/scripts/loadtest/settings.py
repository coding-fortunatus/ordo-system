"""Settings for the multi-school load test (scripts/loadtest/).

Production-like: DEBUG off (no per-query memory log), and Celery on its own
Redis database so a dev worker on the default broker never picks up the
test's jobs. Mail goes to the console so a failure alert cannot try SMTP.

LOADTEST_DB_NAME points the run at another database on the same server (an
isolated copy, e.g. to try a branch whose migrations the dev DB must not get).
Set REDIS_URL too so cache and channel keys don't mix with the dev stack's.
"""
import os

from core.settings import *  # noqa: F401,F403

DEBUG = False
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
CELERY_BROKER_URL = os.environ.get("LOADTEST_BROKER_URL", "redis://localhost:6379/5")

if os.environ.get("LOADTEST_DB_NAME"):
    for alias in ("default", "observability"):
        DATABASES[alias]["NAME"] = os.environ["LOADTEST_DB_NAME"]  # noqa: F405
