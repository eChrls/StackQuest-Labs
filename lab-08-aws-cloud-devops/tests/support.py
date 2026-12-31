"""Helpers shared by the lab tests. They read the project files and run the application locally."""
import json
import os
import re
import shlex
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent


def api_service():
    return yaml.safe_load((ROOT / "compose.yml").read_text())["services"]["api"]


def _pairs(lines):
    return dict(line.split("=", 1) for line in map(str.strip, lines) if "=" in line and not line.startswith("#"))


def compose_environment():
    """Variables that Compose gives to the api service (`env_file` first, then `environment`)."""
    service = api_service()
    values = {}
    files = service.get("env_file") or []
    for entry in [files] if isinstance(files, str) else files:
        path = ROOT / (entry["path"] if isinstance(entry, dict) else entry)
        if path.exists():
            values.update(_pairs(path.read_text().splitlines()))
    environment = service.get("environment") or {}
    values.update(_pairs(environment) if isinstance(environment, list) else environment)
    # "${NAME:-default}" takes its default: the tests define no host variables.
    return {k: re.sub(r"\$\{\w+(?::?-([^}]*))?\}", lambda m: m.group(1) or "", str(v))
            for k, v in values.items() if v is not None}


def image_environment():
    """`ENV` lines of the Dockerfile."""
    values = {}
    for line in (ROOT / "Dockerfile").read_text().splitlines():
        if line.startswith("ENV "):
            words = shlex.split(line[4:])
            values.update(_pairs(words) if "=" in words[0] else {words[0]: " ".join(words[1:])})
    return values


def runtime_environment():
    return {**image_environment(), **compose_environment()}


def published_port():
    """Returns (host address, container port) of the first published port."""
    entry = api_service()["ports"][0]
    if isinstance(entry, dict):
        return entry.get("host_ip", ""), int(entry["target"])
    parts = str(entry).split("/")[0].split(":")
    return (parts[0] if len(parts) == 3 else ""), int(parts[-1])


def container_address():
    """Address that other containers would use to reach this one."""
    address = socket.gethostbyname(socket.gethostname())
    assert not address.startswith("127."), "The test needs a network interface other than loopback"
    return address


def get(host, port, path):
    try:
        with urllib.request.urlopen(f"http://{host}:{port}{path}", timeout=3) as response:
            return response.status, response.read().decode()
    except urllib.error.HTTPError as error:
        return error.code, ""
    except OSError as error:
        return None, str(error)


def _listening(host, port):
    with socket.socket() as probe:
        return probe.connect_ex((host, port)) == 0


@contextmanager
def running_app():
    """Starts app/main.py with the deployment's variables, on a free port instead of APP_PORT."""
    with socket.socket() as probe:
        probe.bind(("0.0.0.0", 0))
        port = probe.getsockname()[1]
    environment = {"PATH": os.environ["PATH"], **runtime_environment(), "APP_PORT": str(port), "PYTHONUNBUFFERED": "1"}
    with tempfile.TemporaryFile("w+") as log:
        process = subprocess.Popen([sys.executable, "app/main.py"], cwd=ROOT, env=environment,
                                   stdout=log, stderr=subprocess.STDOUT)
        try:
            deadline = time.time() + 10
            while not any(_listening(host, port) for host in ("127.0.0.1", socket.gethostbyname(socket.gethostname()))):
                log.seek(0)
                assert process.poll() is None and time.time() < deadline, "The application did not start:\n" + log.read()
                time.sleep(0.05)

            def output():
                time.sleep(0.2)
                log.seek(0)
                return log.read()

            yield port, output
        finally:
            process.kill()
            process.wait()


def _terraform(folder, *args):
    result = subprocess.run(["terraform", *args], cwd=folder, capture_output=True, text=True, timeout=150)
    assert result.returncode == 0, f"terraform {' '.join(args)} failed:\n{result.stdout[-3000:]}{result.stderr[-3000:]}"
    return result.stdout


def _copy_of_infra(folder):
    for source in (ROOT / "infra").iterdir():
        if source.suffix in (".tf", ".tfvars"):
            shutil.copy(source, folder)


# A mock provider: the whole configuration is "applied" in memory, with no AWS account or credentials.
MOCK_RUN = """
mock_provider "aws" {
  mock_data "aws_availability_zones" {
    defaults = {
      names = ["eu-west-1a", "eu-west-1b", "eu-west-1c"]
    }
  }
}

variables {
  db_username = "lab_user"
  db_password = "only-for-the-mock-run"
}

run "plan" {
  command = apply
}
"""


@lru_cache(maxsize=None)
def resources():
    """Every resource of infra/ as Terraform would create it."""
    with tempfile.TemporaryDirectory() as folder:
        _copy_of_infra(folder)
        (Path(folder) / "mock.tftest.hcl").write_text(MOCK_RUN)
        _terraform(folder, "init", "-backend=false", "-input=false", "-no-color")
        output = _terraform(folder, "test", "-json", "-verbose")
    for line in output.splitlines():
        message = json.loads(line)
        if message.get("type") == "test_state":
            state = message["test_state"]
            return _flatten(state.get("values", state)["root_module"])
    raise AssertionError("Terraform did not report the resources:\n" + output[-3000:])


def _flatten(module):
    found = list(module.get("resources", []))
    for child in module.get("child_modules", []):
        found += _flatten(child)
    return found


def of_type(kind):
    return [r for r in resources() if r["type"] == kind and r.get("mode", "managed") == "managed"]


def security_group(name):
    groups = [g for g in of_type("aws_security_group") if g["values"].get("name") == name]
    assert len(groups) == 1, f"Expected one security group named {name}"
    return groups[0]["values"]


def rules(group, direction):
    """Ingress or egress rules of a group, whether written inline or as separate resources."""
    found = [{"from": r.get("from_port"), "to": r.get("to_port"), "protocol": r.get("protocol"),
              "cidrs": [*(r.get("cidr_blocks") or []), *(r.get("ipv6_cidr_blocks") or [])],
              "groups": list(r.get("security_groups") or []), "self": bool(r.get("self"))}
             for r in group.get(direction) or []]
    separate = [r["values"] for r in of_type(f"aws_vpc_security_group_{direction}_rule")]
    separate += [r["values"] for r in of_type("aws_security_group_rule") if r["values"].get("type") == direction]
    for r in separate:
        if r.get("security_group_id") != group["id"]:
            continue
        cidrs = [r.get("cidr_ipv4"), r.get("cidr_ipv6"), *(r.get("cidr_blocks") or []),
                 *(r.get("ipv6_cidr_blocks") or [])]
        sources = [r.get("referenced_security_group_id"), r.get("source_security_group_id")]
        duplicate = {"from": r.get("from_port"), "to": r.get("to_port"), "protocol": r.get("protocol", r.get("ip_protocol")),
                     "cidrs": [c for c in cidrs if c], "groups": [s for s in sources if s], "self": bool(r.get("self"))}
        if duplicate not in found:
            found.append(duplicate)
    # With a mock provider, an unset computed block can show up as an empty rule.
    return [r for r in found if r["cidrs"] or r["groups"] or r["self"]]


def covers(rule, port):
    return str(rule["protocol"]) == "-1" or (rule["from"] is not None and rule["from"] <= port <= rule["to"])


def validate():
    with tempfile.TemporaryDirectory() as folder:
        _copy_of_infra(folder)
        _terraform(folder, "init", "-backend=false", "-input=false", "-no-color")
        _terraform(folder, "validate", "-no-color")
