"""Run one of your queries on the sample data and print the result.

Usage: python run.py queries/wishlist_summary.sql
"""
import sys
from pathlib import Path

from db import connect, load, run_query
from sample import ORDERS, WISHLISTS

name = Path(sys.argv[1]).stem if len(sys.argv) > 1 else "wishlist_summary"
schema, rows = ("orders.sql", ORDERS) if name == "delivery_delays" else ("wishlists.sql", WISHLISTS)
connection = connect()
load(connection, schema, rows)
columns, result = run_query(connection, Path("queries") / f"{name}.sql")
print(" | ".join(columns))
for row in result:
    print(" | ".join(str(value) for value in row))
