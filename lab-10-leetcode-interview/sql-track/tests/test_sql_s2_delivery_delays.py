from datetime import date, timedelta
from decimal import Decimal

from db import ROOT, load, run_query
from sample import ORDERS

QUERY = ROOT / "queries" / "delivery_delays.sql"
COLUMNS = ["order_id", "customer_id", "delay_days", "average_monthly_delay"]


def outliers(connection, rows):
    load(connection, "orders.sql", rows)
    columns, result = run_query(connection, QUERY)
    assert columns == COLUMNS
    return sorted((int(o), c, int(d), Decimal(str(a))) for o, c, d, a in result)


def order(number, ordered, delay, expected_after=5):
    expected = date.fromisoformat(ordered) + timedelta(days=expected_after)
    return (number, f"C{number}", ordered, expected.isoformat(), (expected + timedelta(days=delay)).isoformat())


def test_s2_example_from_the_statement(connection):
    assert outliers(connection, ORDERS) == [(2005, "U005", 207, Decimal("35.50"))]


def test_s2_exactly_five_times_the_average_does_not_qualify(connection):
    # Average 2.00, so the limit is 10 days: order 1 sits on it.
    rows = [order(1, "2026-01-02", 10)] + [order(n, "2026-01-03", 0) for n in range(2, 6)]
    assert outliers(connection, {"orders": rows}) == []


def test_s2_the_same_month_of_another_year_is_a_different_month(connection):
    rows = [order(1, "2025-01-10", 30)] + [order(n, "2025-01-11", 0) for n in range(2, 8)]
    rows += [order(n, "2026-01-12", 100) for n in range(8, 14)]
    assert outliers(connection, {"orders": rows}) == [(1, "C1", 30, Decimal("4.29"))]


def test_s2_the_month_is_the_month_of_the_order(connection):
    # Ordered at the end of May but expected in June: it belongs to May.
    rows = [order(1, "2026-05-30", 40)] + [order(n, "2026-05-02", 0) for n in range(2, 8)]
    rows += [order(n, "2026-06-03", 50) for n in range(8, 14)]
    assert outliers(connection, {"orders": rows}) == [(1, "C1", 40, Decimal("5.71"))]
