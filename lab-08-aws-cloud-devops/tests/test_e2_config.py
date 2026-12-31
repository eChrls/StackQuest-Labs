"""E2: runtime configuration of the api service."""
import json

from support import compose_environment, get, running_app

GREETING = "hello from lab08"


def test_config_endpoint_returns_the_greeting():
    with running_app() as (port, _):
        status, body = get("127.0.0.1", port, "/config")
        if status is None:
            from support import container_address
            status, body = get(container_address(), port, "/config")
    assert status == 200 and json.loads(body)["greeting"] == GREETING, f"/config answered {status} {body}"


def test_greeting_is_provided_by_the_deployment():
    assert compose_environment().get("APP_GREETING") == GREETING, "The api service does not receive the greeting"
