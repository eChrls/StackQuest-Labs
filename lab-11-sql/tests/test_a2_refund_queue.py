"""Several workers share the queue: these tests use real, separate connections."""
from concurrent.futures import ThreadPoolExecutor

import pytest

from db import connect, reset, run_query

QUERY = "queries/claim_refund.sql"


@pytest.fixture()
def queue(db):
    def load(*refunds):
        """refunds: (id, status, requested_at)."""
        reset(db, rows={
            "customers": [("id", "name", "email"), (1, "Ada", "ada@example.com")],
            "orders": [("id", "customer_id", "status", "ordered_at"), (1, 1, "paid", "2026-01-01")],
            "payments": [("id", "order_id", "amount", "status", "received_at"), (1, 1, 500, "captured", "2026-01-01")],
            "refunds": [("id", "payment_id", "amount", "status", "requested_at"),
                        *[(n, 1, 5, status, when) for n, status, when in refunds]],
        })
        return db
    return load


def claim(connection, worker):
    columns, rows = run_query(connection, QUERY, worker=worker)
    assert columns == ["refund_id"]
    return rows[0][0] if rows else None


def state(db):
    return db.execute("SELECT id, status, worker FROM refunds ORDER BY id").fetchall()


def pending(number, minute):
    return (number, "pending", f"2026-01-01 10:{minute:02d}")


def test_a2_the_oldest_pending_refund_is_claimed(queue):
    db = queue((1, "done", "2026-01-01 09:00"), pending(2, 30), pending(3, 10))
    assert claim(db, "ana") == 3
    assert state(db) == [(1, "done", None), (2, "pending", None), (3, "processing", "ana")]


def test_a2_requests_at_the_same_time_go_by_id(queue):
    db = queue(pending(9, 0), pending(4, 0))
    assert claim(db, "ana") == 4


def test_a2_an_empty_queue_gives_no_rows(queue):
    db = queue((1, "processing", "2026-01-01 09:00"))
    assert claim(db, "ana") is None


def test_a2_a_second_worker_takes_the_next_one_without_waiting(queue):
    db = queue(pending(1, 0), pending(2, 1))
    with connect(autocommit=False) as first, connect(lock_timeout="1s") as second:
        assert claim(first, "ana") == 1
        assert claim(second, "bea") == 2
        first.commit()
    assert state(db) == [(1, "processing", "ana"), (2, "processing", "bea")]


def test_a2_with_one_refund_the_second_worker_gets_nothing_without_waiting(queue):
    db = queue(pending(1, 0))
    with connect(autocommit=False) as first, connect(lock_timeout="1s") as second:
        assert claim(first, "ana") == 1
        assert claim(second, "bea") is None
        first.commit()
    assert state(db) == [(1, "processing", "ana")]


def test_a2_if_a_worker_rolls_back_the_refund_is_free_again(queue):
    db = queue(pending(1, 0))
    with connect(autocommit=False) as first:
        assert claim(first, "ana") == 1
        first.rollback()
    assert claim(db, "bea") == 1


def test_a2_many_workers_never_share_a_refund(queue):
    db = queue(*[pending(n, n % 60) for n in range(1, 41)])

    def drain(worker):
        taken = []
        with connect() as connection:
            for _ in range(60):
                number = claim(connection, worker)
                if number is None:
                    break
                taken.append(number)
        return taken

    with ThreadPoolExecutor(8) as pool:
        taken = [n for result in pool.map(drain, [f"w{i}" for i in range(8)]) for n in result]
    assert sorted(taken) == list(range(1, 41))
