import pytest

from billing_cli import TARIFF, invoice, row


def split(folder, start, end):
    """Where one kWh used between two moments is billed."""
    bill = invoice(folder, [row("A", start, "0"), row("A", end, "1")])
    return bill["peak_kwh"], bill["offpeak_kwh"]


PEAK = ("1.000", "0.000")
OFF = ("0.000", "1.000")


@pytest.mark.parametrize("start, end, expected", [
    ("01 07:45", "01 08:15", OFF),
    ("01 08:00", "01 09:00", PEAK),
    ("01 19:45", "01 20:30", PEAK),
    ("01 20:00", "01 21:00", OFF),
    ("05 12:00", "05 13:00", PEAK),
    ("06 12:00", "06 13:00", OFF),
    ("07 12:00", "07 13:00", OFF),
])
def test_the_rate_is_the_one_of_the_moment_the_interval_starts(tmp_path, start, end, expected):
    assert split(tmp_path, start, end) == expected


def test_adds_energy_and_standing_charge(tmp_path):
    bill = invoice(tmp_path, [row("A", "01 09:00", "0"), row("A", "01 21:00", "10"), row("A", "02 09:00", "30")])
    assert (bill["peak_kwh"], bill["offpeak_kwh"]) == ("10.000", "20.000")
    assert (bill["energy_cost"], bill["standing_charge"], bill["total"]) == ("4.90", "0.80", "5.70")


def test_rounds_half_a_cent_up(tmp_path):
    tariff = {**TARIFF, "offpeak": "0.125", "standing_charge_per_day": "0.005"}
    bill = invoice(tmp_path, [row("A", "06 09:00", "0"), row("A", "06 10:00", "5")], tariff=tariff)
    assert (bill["energy_cost"], bill["standing_charge"], bill["total"]) == ("0.63", "0.01", "0.64")


def test_rounds_the_energy_once_not_each_part(tmp_path):
    tariff = {**TARIFF, "peak": "0.125", "offpeak": "0.125", "standing_charge_per_day": "0"}
    bill = invoice(tmp_path, [row("A", "01 09:00", "0"), row("A", "01 21:00", "1"), row("A", "01 22:00", "2")], tariff=tariff)
    assert bill["energy_cost"] == "0.25"


def test_adds_many_small_readings_without_drifting(tmp_path):
    rows = [row("A", f"06 {h:02}:00", f"{h / 10:.1f}") for h in range(24)]
    bill = invoice(tmp_path, rows, tariff={**TARIFF, "offpeak": "0.05", "standing_charge_per_day": "0"})
    assert (bill["offpeak_kwh"], bill["energy_cost"]) == ("2.300", "0.12")
