from decimal import Decimal

from billing_cli import invoice, report, row


def used(bill):
    return Decimal(bill["peak_kwh"]) + Decimal(bill["offpeak_kwh"])


def test_bills_the_difference_between_readings(tmp_path):
    bill = invoice(tmp_path, [row("A", "01 09:00", "100"), row("A", "01 10:00", "103.5"), row("A", "02 10:00", "110")])
    assert used(bill) == Decimal("10")
    assert bill["meter_id"] == "A"
    assert (bill["from"], bill["to"]) == ("2027-03-01T09:00:00Z", "2027-03-02T10:00:00Z")
    assert bill["days"] == 2
    assert bill["anomalies"] == 0


def test_counts_the_calendar_days_touched(tmp_path):
    assert invoice(tmp_path, [row("A", "01 23:00", "1"), row("A", "02 01:00", "2")])["days"] == 2


def test_accepts_readings_in_any_order(tmp_path):
    bill = invoice(tmp_path, [row("A", "03 09:00", "30"), row("A", "01 09:00", "10"), row("A", "02 09:00", "15")])
    assert used(bill) == Decimal("20")
    assert bill["from"] == "2027-03-01T09:00:00Z"


def test_keeps_each_meter_apart_and_sorts_them(tmp_path):
    out = report(tmp_path, [
        row("B", "01 09:00", "500"), row("A", "01 09:00", "1"),
        row("B", "01 10:00", "502"), row("A", "01 10:00", "6"),
    ])
    assert out["currency"] == "EUR"
    assert [b["meter_id"] for b in out["invoices"]] == ["A", "B"]
    assert [used(b) for b in out["invoices"]] == [Decimal("5"), Decimal("2")]


def test_leaves_out_a_meter_with_a_single_reading(tmp_path):
    out = report(tmp_path, [row("A", "01 09:00", "1"), row("A", "01 10:00", "2"), row("ALONE", "01 09:00", "7")])
    assert [b["meter_id"] for b in out["invoices"]] == ["A"]


def test_prints_an_empty_list_for_an_empty_file(tmp_path):
    assert report(tmp_path, []) == {"currency": "EUR", "invoices": []}
