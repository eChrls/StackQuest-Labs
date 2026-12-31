import psycopg
import pytest

from db import reset, run_script

SCRIPT = "queries/remove_duplicates.sql"


def payment(number, order, ref, received="2026-03-01 10:00"):
    return (number, order, 20, "captured", ref, received)


def cleaned(db, *payments):
    reset(db, rows={
        "customers": [("id", "name", "email"), (1, "Ada", "ada@example.com")],
        "orders": [("id", "customer_id", "status", "ordered_at"), *[(n, 1, "paid", "2026-03-01") for n in (1, 2, 3)]],
        "payments": [("id", "order_id", "amount", "status", "provider_ref", "received_at"), *payments],
    })
    run_script(db, SCRIPT)
    return [row[0] for row in db.execute("SELECT id FROM payments ORDER BY id")]


def insert(db, number, order, ref):
    db.execute("INSERT INTO payments VALUES (%s, %s, 20, 'captured', %s, '2026-03-02')", (number, order, ref))


def test_i2_one_copy_of_a_repeated_callback_remains(db):
    assert cleaned(db, payment(1, 1, "A"), payment(2, 1, "A"), payment(3, 1, "A"), payment(4, 1, "B")) == [1, 4]


def test_i2_the_copy_that_arrived_first_is_kept(db):
    assert cleaned(db, payment(1, 1, "A", "2026-03-01 10:05"), payment(2, 1, "A", "2026-03-01 10:00")) == [2]


def test_i2_at_the_same_instant_the_lowest_id_is_kept(db):
    assert cleaned(db, payment(8, 1, "A"), payment(5, 1, "A")) == [5]


def test_i2_cash_payments_are_never_duplicates(db):
    assert cleaned(db, payment(1, 1, None), payment(2, 1, None), payment(3, 2, None)) == [1, 2, 3]


def test_i2_the_same_reference_on_another_order_is_another_payment(db):
    assert cleaned(db, payment(1, 1, "A"), payment(2, 2, "A"), payment(3, 3, "A")) == [1, 2, 3]


def test_i2_the_database_refuses_the_next_duplicate(db):
    cleaned(db, payment(1, 1, "A"), payment(2, 1, "A"))
    with pytest.raises(psycopg.errors.UniqueViolation):
        insert(db, 50, 1, "A")


def test_i2_legitimate_payments_are_still_accepted(db):
    cleaned(db, payment(1, 1, "A"), payment(2, 1, None))
    insert(db, 50, 1, "B")
    insert(db, 51, 2, "A")
    insert(db, 52, 1, None)
    assert db.execute("SELECT count(*) FROM payments").fetchone() == (5,)
