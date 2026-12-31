"""Runs your program as a user would: `python main.py ...`."""
import json
import subprocess
import sys
from pathlib import Path

PROGRAM = Path(__file__).resolve().parents[1] / "main.py"
TARIFF = {"currency": "EUR", "peak": "0.25", "offpeak": "0.12", "standing_charge_per_day": "0.40"}
HEADER = "meter_id,timestamp,kwh_total"


def run(folder, rows, *options, tariff=TARIFF):
    """Writes the two files in `folder` and runs the program on them."""
    readings = folder / "readings.csv"
    readings.write_text("\n".join([HEADER, *rows]) + "\n", encoding="utf-8")
    prices = folder / "tariff.json"
    prices.write_text(tariff if isinstance(tariff, str) else json.dumps(tariff), encoding="utf-8")
    return command(folder, str(readings), str(prices), *options)


def command(folder, *arguments):
    return subprocess.run(
        [sys.executable, str(PROGRAM), *arguments], cwd=folder, capture_output=True, text=True, timeout=30
    )


def report(folder, rows, *options, **kwargs):
    """The JSON that the program prints, after checking that it succeeded."""
    result = run(folder, rows, *options, **kwargs)
    assert result.returncode == 0, result.stderr or result.stdout
    return json.loads(result.stdout)


def invoice(folder, rows, **kwargs):
    """The only invoice of a file with one meter."""
    invoices = report(folder, rows, **kwargs)["invoices"]
    assert len(invoices) == 1, invoices
    return invoices[0]


def row(meter, moment, kwh):
    """row("A", "01 09:00", "12.5"): a reading of March 2027. The 1st is a Monday."""
    day, time = moment.split()
    return f"{meter},2027-03-{day}T{time}:00Z,{kwh}"
