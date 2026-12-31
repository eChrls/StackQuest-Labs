import pytest

from billing_cli import invoice, report, row, run

GOOD = [row("A", "06 09:00", "10"), row("A", "06 11:00", "14")]


def test_a_later_line_corrects_an_earlier_reading(tmp_path):
    bill = invoice(tmp_path, [*GOOD, row("A", "06 11:00", "12")])
    assert bill["offpeak_kwh"] == "2.000"
    assert bill["anomalies"] == 0


@pytest.mark.parametrize("bad", [
    "A,2027-03-06T10:00:00Z",
    "A,2027-03-06T10:00:00Z,11,extra",
    "A,yesterday,11",
    "A,2027-03-32T10:00:00Z,11",
    "A,2027-03-06T10:00:00Z,eleven",
    "A,2027-03-06T10:00:00Z,-1",
    "A,2027-03-06T10:00:00Z,nan",
    ",2027-03-06T10:00:00Z,11",
])
def test_skips_a_wrong_line_and_says_which(tmp_path, bad):
    result = run(tmp_path, [GOOD[0], bad, GOOD[1]])
    assert result.returncode == 0, result.stderr
    # The header is line 1, so the wrong line is line 3.
    assert "line 3" in result.stderr
    assert '"4.000"' in result.stdout


def test_ignores_blank_lines_without_a_warning(tmp_path):
    result = run(tmp_path, [GOOD[0], "", GOOD[1], ""])
    assert result.returncode == 0, result.stderr
    assert result.stderr == ""


def test_does_not_bill_a_register_that_goes_backwards(tmp_path):
    bill = invoice(tmp_path, [
        row("A", "06 09:00", "100"), row("A", "06 10:00", "103"),
        row("A", "06 11:00", "2"), row("A", "06 12:00", "7"),
    ])
    assert bill["offpeak_kwh"] == "8.000"
    assert bill["anomalies"] == 1


def test_a_meter_with_only_wrong_lines_has_no_invoice(tmp_path):
    out = report(tmp_path, ["BROKEN,soon,1", *GOOD])
    assert [b["meter_id"] for b in out["invoices"]] == ["A"]
