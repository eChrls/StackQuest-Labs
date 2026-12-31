"""I3: the health probe, the logs and the alarm described in observability.json."""
import json
import operator
import re

from support import ROOT, container_address, get, running_app

# Retention periods that CloudWatch Logs accepts, in days (0 is left out on purpose).
RETENTION = (1, 3, 5, 7, 14, 30, 60, 90, 120, 150, 180, 365, 400, 545, 731, 1096, 1827, 2192, 2557, 2922, 3288, 3653)
OPERATORS = {"=": operator.eq, "!=": operator.ne, ">": operator.gt, ">=": operator.ge, "<": operator.lt, "<=": operator.le}


def settings():
    return json.loads((ROOT / "observability.json").read_text())


def request(port, path):
    status, body = get("127.0.0.1", port, path)
    if status is None:
        status, body = get(container_address(), port, path)
    return status, body


def matches(pattern, event):
    """A small subset of the CloudWatch JSON filter syntax: comparisons joined by && and ||."""
    def condition(text):
        found = re.fullmatch(r'\s*\(?\s*\$\.(\w+)\s*(>=|<=|!=|=|>|<)\s*"?([^"()]*?)"?\s*\)?\s*', text)
        assert found, f"Unsupported filter condition: {text}"
        field, symbol, expected = found.groups()
        actual = event.get(field)
        if isinstance(actual, (int, float)):
            expected = float(expected)
        return actual is not None and OPERATORS[symbol](actual, expected)

    body = pattern.strip()
    assert body.startswith("{") and body.endswith("}"), "The filter pattern must be a JSON filter: { ... }"
    return any(all(condition(c) for c in part.split("&&")) for part in body[1:-1].split("||"))


def test_health_probe_reaches_the_service():
    with running_app() as (port, _):
        status, body = request(port, settings()["health_path"])
    assert status == 200 and '"ok"' in body, f"The probe gets {status} from {settings()['health_path']}"


def test_logs_are_kept_long_enough_to_investigate():
    days = settings()["log_retention_days"]
    assert days in RETENTION and days >= 14, f"Logs are kept for {days} days"


def test_every_request_is_logged_as_a_structured_event():
    with running_app() as (port, output):
        request(port, "/health")
        request(port, "/missing")
        lines = [json.loads(line) for line in output().splitlines() if line.startswith("{")]
    logged = {(e["event"], e["method"], e["path"], e["status"]) for e in lines}
    assert {("http_request", "GET", "/health", 200), ("http_request", "GET", "/missing", 404)} <= logged


def test_metric_counts_server_errors_only():
    pattern = settings()["metric_filter"]["pattern"]
    event = {"event": "http_request", "method": "GET", "path": "/config"}
    assert settings()["metric_filter"]["value"] == 1
    assert all(matches(pattern, {**event, "status": code}) for code in (500, 502, 503))
    assert not any(matches(pattern, {**event, "status": code}) for code in (200, 301, 404))


def test_alarm_watches_that_metric():
    alarm = settings()["alarm"]
    assert alarm["metric"] == settings()["metric_filter"]["name"]
    assert alarm["threshold"] > 0 and alarm["treat_missing_data"] == "notBreaching"
