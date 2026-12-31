from decimal import Decimal

from db import reset, run_query

QUERY = "queries/customer_balances.sql"
COLUMNS = ["customer_id", "name", "order_count", "paid_total"]
WHEN = "2026-02-01 10:00"


def balances(db, customers, orders=(), payments=()):
    reset(db, rows={
        "customers": [("id", "name", "email"), *[(i, n, f"c{i}@example.com") for i, n in customers]],
        "orders": [("id", "customer_id", "status", "ordered_at"), *[(i, c, s, WHEN) for i, c, s in orders]],
        "payments": [("id", "order_id", "amount", "status", "received_at"),
                     *[(n, o, a, s, WHEN) for n, (o, a, s) in enumerate(payments, 1)]],
    })
    columns, rows = run_query(db, QUERY)
    assert columns == COLUMNS
    return [(c, n, count, Decimal(total) if total is not None else None) for c, n, count, total in rows]


def test_e1_one_paid_order(db):
    assert balances(db, [(1, "Ada")], [(1, 1, "paid")], [(1, "30.00", "captured")]) == [(1, "Ada", 1, Decimal(30))]


def test_e1_a_customer_without_orders_is_listed_with_zeros(db):
    assert balances(db, [(1, "Ada")]) == [(1, "Ada", 0, Decimal(0))]


def test_e1_an_order_without_payments_still_counts(db):
    assert balances(db, [(1, "Ada")], [(1, 1, "pending")]) == [(1, "Ada", 1, Decimal(0))]


def test_e1_an_order_paid_in_two_parts_is_one_order(db):
    result = balances(db, [(1, "Ada")], [(1, 1, "paid")], [(1, "10.00", "captured"), (1, "15.00", "captured")])
    assert result == [(1, "Ada", 1, Decimal(25))]


def test_e1_two_payments_of_the_same_amount_both_count(db):
    result = balances(db, [(1, "Ada")], [(1, 1, "paid")], [(1, "10.00", "captured"), (1, "10.00", "captured")])
    assert result == [(1, "Ada", 1, Decimal(20))]


def test_e1_failed_payments_and_cancelled_orders_do_not_count(db):
    result = balances(db, [(1, "Ada")], [(1, 1, "paid"), (2, 1, "cancelled")],
                      [(1, "10.00", "failed"), (1, "10.00", "captured"), (2, "99.00", "captured")])
    assert result == [(1, "Ada", 1, Decimal(10))]


def test_e1_two_customers_with_the_same_name_are_two_rows(db):
    result = balances(db, [(2, "Sam"), (1, "Sam")], [(1, 1, "paid"), (2, 2, "paid")],
                      [(1, "5.00", "captured"), (2, "7.00", "captured")])
    assert result == [(1, "Sam", 1, Decimal(5)), (2, "Sam", 1, Decimal(7))]
