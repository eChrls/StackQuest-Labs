"""Checks your tests: they must pass with correct versions of the limiter and fail with each broken one.

Do not edit. The versions are packed so that you do not read them by accident.
"""
import base64
import shutil
import subprocess
import sys
import tempfile
import zlib
from functools import cache
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
TEXT = zlib.decompress(base64.b64decode((ROOT / ".grading/versions.dat").read_bytes())).decode()
VERSIONS = dict(block.split("\n", 1) for block in TEXT.split("\x01")[1:])


@cache
def run(version):
    """Run your tests in a copy of the project that holds one version of the limiter."""
    with tempfile.TemporaryDirectory() as folder:
        copy = Path(folder) / "project"
        shutil.copytree(ROOT, copy, ignore=shutil.ignore_patterns("grading", ".grading", "__pycache__"))
        (copy / "rate_limiter.py").write_text(VERSIONS[version])
        return subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider"], cwd=copy,
                              capture_output=True, text=True, timeout=60)


def test_your_tests_pass_with_the_correct_code():
    result = run("correct")
    assert result.returncode == 0, "your tests fail with the correct code:\n" + result.stdout[-2000:]


def test_your_tests_pass_with_another_correct_implementation():
    result = run("equivalent")
    assert result.returncode == 0, ("your tests fail with another implementation that follows every rule: "
                                    "test what the rules say, not how the code does it\n" + result.stdout[-2000:])


@pytest.mark.parametrize("version", [v for v in VERSIONS if v.startswith("rule")])
def test_rule_is_covered(version):
    assert run("correct").returncode == 0, "first make your tests pass with the correct code"
    rule = version[4:].rstrip("abcd")
    # 1 means that at least one of your tests failed.
    assert run(version).returncode == 1, \
        f"rule {rule} is not covered: your tests still pass with a version of the limiter that breaks it"
