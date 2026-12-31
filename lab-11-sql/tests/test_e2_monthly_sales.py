from decimal import Decimal

from db import reset, run_query

QUERY = "queries/monthly_sales.sql"
COLUMNS = ["month", "orders", "revenue", "average_order_value"]
MONTHS = ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"]
EMPTY = (0, Decimal(0), None)


def sales(db, orders):
    """orders: (ordered_at, status, [line totals]). Returns the rows by month and the months in order."""
    lines = [(n, p, 1, total) for n, (_, _, totals) in enumerate(orders, 1) for p, total in enumerate(totals, 1)]
    reset(db, rows={
        "customers": [("id", "name", "email"), (1, "Ada", "ada@example.com")],
        "products": [("id", "name", "category", "price"), *[(p, f"P{p}", "Any", 1) for p in range(1, 6)]],
        "orders": [("id", "customer_id", "status", "ordered_at"),
                   *[(n, 1, status, when) for n, (when, status, _) in enumerate(orders, 1)]],
        "order_items": [("order_id", "product_id", "quantity", "unit_price"), *lines],
    })
    columns, rows = run_query(db, QUERY)
    assert columns == COLUMNS
    return {m: (n, Decimal(r), None if a is None else Decimal(a)) for m, n, r, a in rows}, [row[0] for row in rows]


def expected(**sold):
    return {month: sold.get(f"m{month[-2:]}", EMPTY) for month in MONTHS}


def test_e2_an_order_with_several_lines_is_one_order(db):
    result, _ = sales(db, [("2026-01-10", "paid", ["10.00", "20.00"]), ("2026-01-11", "paid", ["5.00"])])
    assert result["2026-01"] == (2, Decimal("35.00"), Decimal("17.50"))


def test_e2_months_without_sales_are_listed(db):
    result, months = sales(db, [("2026-02-10", "paid", ["10.00"])])
    assert months == MONTHS
    assert result == expected(m02=(1, Decimal(10), Decimal(10)))


def test_e2_the_last_evening_of_june_counts_and_july_does_not(db):
    result, _ = sales(db, [("2026-06-30 23:30", "paid", ["8.00"]), ("2026-07-01 00:00", "paid", ["9.00"]),
                           ("2025-12-31 23:59", "paid", ["7.00"]), ("2026-01-01 00:00", "paid", ["6.00"])])
    assert result == expected(m01=(1, Decimal(6), Decimal(6)), m06=(1, Decimal(8), Decimal(8)))


def test_e2_only_paid_orders_count(db):
    result, _ = sales(db, [("2026-03-01", "paid", ["10.00"]), ("2026-03-02", "pending", ["99.00"]),
                           ("2026-04-02", "cancelled", ["99.00"])])
    assert result == expected(m03=(1, Decimal(10), Decimal(10)))


def test_e2_the_average_is_rounded_to_cents(db):
    result, _ = sales(db, [("2026-05-01", "paid", ["10.00"]), ("2026-05-02", "paid", ["10.00"]),
                           ("2026-05-03", "paid", ["10.01"])])
    assert result["2026-05"] == (3, Decimal("30.01"), Decimal("10.00"))
