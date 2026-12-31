"""The result is checked on a few rows; the work is checked on a large shop with EXPLAIN (ANALYZE, BUFFERS).

Buffers are the 8 kB pages PostgreSQL reads. They do not depend on how fast your computer is.
"""
from datetime import datetime

import pytest

from db import connect, reset, run_query, run_script, statement

QUERY = "queries/order_history.sql"
INDEXES = "queries/order_history_indexes.sql"
COLUMNS = ["order_id", "ordered_at", "status"]
LIMIT = 60


@pytest.fixture(scope="module")
def shop():
    with connect() as connection:
        reset(connection, "volume.sql")
        run_script(connection, INDEXES)
        connection.execute("VACUUM ANALYZE")
        yield connection


def pages_read(db, email):
    params = {"email": email, "year": 2025}
    db.execute("SET max_parallel_workers_per_gather = 0")
    db.execute("SET jit = off")
    query = "EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + statement(QUERY, params)
    plan = db.execute(query, params).fetchone()[0][0]["Plan"]
    return plan["Shared Hit Blocks"] + plan["Shared Read Blocks"]


def history(db, orders, email="ada@example.com", year=2025):
    reset(db, rows={
        "customers": [("id", "name", "email"), (1, "Ada", "Ada@Example.com"), (2, "Bo", "bo@example.com")],
        "orders": [("id", "customer_id", "status", "ordered_at"), *orders],
    })
    run_script(db, INDEXES)
    columns, rows = run_query(db, QUERY, email=email, year=year)
    assert columns == COLUMNS
    return [row[0] for row in rows]


def order(number, when, customer=1):
    return (number, customer, "paid", when)


def test_a1_only_that_customer_and_that_year(db):
    orders = [order(1, "2024-12-31 23:59"), order(2, "2025-01-01 00:00"), order(3, "2025-12-31 23:59"),
              order(4, "2026-01-01 00:00"), order(5, "2025-06-01", customer=2)]
    assert history(db, orders) == [3, 2]


def test_a1_the_email_is_not_case_sensitive(db):
    assert history(db, [order(1, "2025-05-05")], email="ADA@example.COM") == [1]


def test_a1_newest_first_and_twenty_at_most(db):
    orders = [order(n, datetime(2025, 3, (n + 1) // 2)) for n in range(1, 31)]
    assert history(db, orders) == list(range(30, 10, -1))


def test_a1_a_customer_with_many_orders_needs_little_work(shop):
    used = pages_read(shop, "customer7@example.com")
    assert used <= LIMIT, f"the query read {used} pages for a customer with many orders; the limit is {LIMIT}"


def test_a1_a_customer_with_few_orders_needs_little_work(shop):
    used = pages_read(shop, "customer8@example.com")
    assert used <= LIMIT, f"the query read {used} pages for a customer with five orders; the limit is {LIMIT}"
