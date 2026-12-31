"""E1: the health endpoint, seen from inside and outside the container."""
from support import (api_service, container_address, get, published_port, running_app, runtime_environment)


def test_health_is_reachable_from_another_container():
    with running_app() as (port, _):
        status, body = get(container_address(), port, "/health")
    assert status == 200, f"Another container cannot reach /health: {body}"


def test_health_answers_inside_the_container():
    with running_app() as (port, _):
        status, body = get("127.0.0.1", port, "/health")
    assert status == 200 and '"ok"' in body, f"/health does not answer inside the container: {body}"


def test_application_listens_on_the_published_container_port():
    assert int(runtime_environment().get("APP_PORT", "8080")) == published_port()[1]


def test_port_stays_published_on_the_host_loopback_only():
    assert published_port()[0] == "127.0.0.1"


def test_healthcheck_is_still_enabled():
    healthcheck = api_service().get("healthcheck") or {}
    assert not healthcheck.get("disable") and "/health" in str(healthcheck.get("test"))
