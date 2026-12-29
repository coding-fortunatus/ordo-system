"""Links from the console into Grafana (spec 0007)."""
import json
from datetime import timedelta
from urllib.parse import urlencode

from django.conf import settings

# The data sources' uids in deploy/grafana/provisioning/datasources.
TEMPO_UID = "tempo"
LOKI_UID = "loki"
# Either side of the moment a link is about. A job can run for an hour.
AROUND = timedelta(hours=2)


def _ms(at):
    return str(int(at.timestamp() * 1000))


def trace_url(trace_id, at):
    """Grafana's page for one trace, or None when Grafana isn't set up."""
    if not settings.GRAFANA_URL or not trace_id:
        return None
    return _explore("tempo", TEMPO_UID, {"queryType": "traceql", "query": trace_id}, at)


def logs_url(trace_id, at):
    """Grafana's page for the log lines of one trace, or None likewise."""
    if not settings.GRAFANA_URL or not trace_id:
        return None
    expr = f'{{service_name=~"ordo-.+"}} | trace_id="{trace_id}"'
    return _explore("loki", LOKI_UID, {"queryType": "range", "expr": expr}, at)


def _explore(kind, uid, query, at):
    pane = {
        "datasource": uid,
        "queries": [{"refId": "A", "datasource": {"type": kind, "uid": uid}, **query}],
        "range": {"from": _ms(at - AROUND), "to": _ms(at + AROUND)},
    }
    query = urlencode({"schemaVersion": 1, "orgId": 1, "panes": json.dumps({"ordo": pane}, separators=(",", ":"))})
    return f"{settings.GRAFANA_URL.rstrip('/')}/explore?{query}"
