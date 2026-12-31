import pytest

from billing_cli import TARIFF, command, report, row, run

ROWS = [row("A", "01 09:00", "1"), row("A", "01 10:00", "2"), row("B", "01 09:00", "1"), row("B", "01 10:00", "3")]


def failed(result, code):
    assert result.returncode == code, f"exit code {result.returncode}\n{result.stderr}"
    assert result.stdout == ""
    assert result.stderr.strip()
    assert "Traceback" not in result.stderr


def test_bills_only_the_meter_asked_for(tmp_path):
    out = report(tmp_path, ROWS, "--meter", "B")
    assert [b["meter_id"] for b in out["invoices"]] == ["B"]


def test_fails_for_a_meter_that_is_not_in_the_file(tmp_path):
    result = run(tmp_path, ROWS, "--meter", "Z")
    failed(result, 1)
    assert "Z" in result.stderr


@pytest.mark.parametrize("arguments", [(), ("readings.csv",), ("a.csv", "b.json", "--colour")])
def test_fails_with_code_2_when_used_wrongly(tmp_path, arguments):
    failed(command(tmp_path, *arguments), 2)


def test_fails_when_a_file_does_not_exist(tmp_path):
    result = command(tmp_path, "nowhere.csv", "nothing.json")
    failed(result, 1)


@pytest.mark.parametrize("tariff", [
    "not json",
    {"currency": "EUR"},
    {**TARIFF, "peak": "free"},
])
def test_fails_when_the_tariff_is_wrong(tmp_path, tariff):
    failed(run(tmp_path, ROWS, tariff=tariff), 1)
