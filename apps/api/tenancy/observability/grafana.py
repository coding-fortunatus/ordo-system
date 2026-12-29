"""Links from the console into Grafana (spec 0007)."""
import json
from datetime import timedelta
from urllib.parse import urlencode

from django.conf import settings

# The data source's uid in deploy/grafana/provisioning/datasources.
TEMPO_UID = "tempo"
# Either side of the moment a link is about. A job can run for an hour.
AROUND = timedelta(hours=2)


def _ms(at):
    return str(int(at.timestamp() * 1000))


def trace_url(trace_id, at):
    """Grafana's page for one trace, or None when Grafana isn't set up."""
    if not settings.GRAFANA_URL or not trace_id:
        return None
    source = {"type": "tempo", "uid": TEMPO_UID}
    pane = {
        "datasource": TEMPO_UID,
        "queries": [{"refId": "A", "datasource": source, "queryType": "traceql", "query": trace_id}],
        "range": {"from": _ms(at - AROUND), "to": _ms(at + AROUND)},
    }
    query = urlencode({"schemaVersion": 1, "orgId": 1, "panes": json.dumps({"trace": pane}, separators=(",", ":"))})
    return f"{settings.GRAFANA_URL.rstrip('/')}/explore?{query}"
