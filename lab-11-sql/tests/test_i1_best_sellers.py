from decimal import Decimal

from db import reset, run_query

QUERY = "queries/best_sellers.sql"
COLUMNS = ["category", "product", "units", "position", "share_pct"]


def best_sellers(db, sales, statuses=None):
    """sales: (category, product, units). Each entry is one order with one line."""
    names = list(dict.fromkeys((c, p) for c, p, _ in sales))
    reset(db, rows={
        "customers": [("id", "name", "email"), (1, "Ada", "ada@example.com")],
        "products": [("id", "name", "category", "price"), *[(i, p, c, 1) for i, (c, p) in enumerate(names, 1)]],
        "orders": [("id", "customer_id", "status", "ordered_at"),
                   *[(n, 1, (statuses or {}).get(n, "paid"), "2026-01-01") for n in range(1, len(sales) + 1)]],
        "order_items": [("order_id", "product_id", "quantity", "unit_price"),
                        *[(n, names.index((c, p)) + 1, units, 1) for n, (c, p, units) in enumerate(sales, 1)]],
    })
    columns, rows = run_query(db, QUERY)
    assert columns == COLUMNS
    return [(c, p, int(u), int(pos), Decimal(s)) for c, p, u, pos, s in rows]


def ranking(rows):
    return [(c, p, u, pos) for c, p, u, pos, _ in rows]


def test_i1_each_category_has_its_own_ranking(db):
    rows = best_sellers(db, [("Office", "Lamp", 2), ("Audio", "Radio", 9), ("Office", "Chair", 5)])
    assert ranking(rows) == [("Audio", "Radio", 9, 1), ("Office", "Chair", 5, 1), ("Office", "Lamp", 2, 2)]


def test_i1_units_of_a_product_are_added_across_orders(db):
    rows = best_sellers(db, [("A", "x", 2), ("A", "y", 3), ("A", "x", 2)])
    assert ranking(rows) == [("A", "x", 4, 1), ("A", "y", 3, 2)]


def test_i1_equal_sales_share_the_position(db):
    rows = best_sellers(db, [("A", "w", 9), ("A", "z", 5), ("A", "x", 5)])
    assert ranking(rows) == [("A", "w", 9, 1), ("A", "x", 5, 2), ("A", "z", 5, 2)]


def test_i1_the_position_after_a_tie_skips(db):
    rows = best_sellers(db, [("A", "w", 9), ("A", "z", 5), ("A", "x", 5), ("A", "y", 2)])
    assert [p for _, p, _, _ in ranking(rows)] == ["w", "x", "z"]


def test_i1_a_tie_in_third_place_shows_every_tied_product(db):
    rows = best_sellers(db, [("A", "a", 9), ("A", "b", 8), ("A", "c", 3), ("A", "d", 3), ("A", "e", 1)])
    assert ranking(rows) == [("A", "a", 9, 1), ("A", "b", 8, 2), ("A", "c", 3, 3), ("A", "d", 3, 3)]


def test_i1_the_share_is_of_everything_sold_in_the_category(db):
    rows = best_sellers(db, [("A", "a", 4), ("A", "b", 3), ("A", "c", 2), ("A", "d", 1), ("B", "e", 3)])
    assert [share for *_, share in rows] == [Decimal("40.0"), Decimal("30.0"), Decimal("20.0"), Decimal("100.0")]


def test_i1_unpaid_orders_are_not_sales(db):
    rows = best_sellers(db, [("A", "a", 1), ("A", "b", 50), ("A", "a", 50)], statuses={2: "pending", 3: "cancelled"})
    assert rows == [("A", "a", 1, 1, Decimal("100.0"))]
