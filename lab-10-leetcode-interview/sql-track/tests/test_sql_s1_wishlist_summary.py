from db import ROOT, load, run_query
from sample import WISHLISTS

QUERY = ROOT / "queries" / "wishlist_summary.sql"
COLUMNS = ["stock_status", "total_products", "total_wishlist_entries"]


def summary(connection, rows):
    load(connection, "wishlists.sql", rows)
    columns, result = run_query(connection, QUERY)
    assert columns == COLUMNS
    return sorted(result)


def test_s1_example_from_the_statement(connection):
    assert summary(connection, WISHLISTS) == [("In Stock", 2, 5), ("Out of Stock", 2, 5)]


def test_s1_counts_products_once_and_entries_every_time(connection):
    rows = {
        "products": [(1, "A", "1.00", 1), (2, "B", "1.00", 0), (3, "Never wished", "1.00", 1),
                     (4, "Never wished either", "1.00", 0)],
        "wishlists": [(1, "a@example.com"), (1, "b@example.com"), (1, "c@example.com"), (2, "a@example.com")],
    }
    assert summary(connection, rows) == [("In Stock", 1, 3), ("Out of Stock", 1, 1)]


def test_s1_a_status_without_wishlists_does_not_appear(connection):
    rows = {
        "products": [(1, "A", "1.00", 1), (2, "Unloved", "1.00", 0)],
        "wishlists": [(1, "a@example.com"), (1, "b@example.com")],
    }
    assert summary(connection, rows) == [("In Stock", 1, 2)]
