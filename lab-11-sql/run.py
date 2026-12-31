"""Run one of your files against the sample data and print the result.

Usage:
    python run.py queries/customer_balances.sql
    python run.py queries/claim_refund.sql worker=ana
    python run.py queries/remove_duplicates.sql          (a script: prints the payments that remain)
    python run.py --plan queries/order_history.sql email=customer7@example.com year=2025
"""
import sys
from pathlib import Path

from db import connect, reset, run_query, run_script, statement


def show(columns, rows):
    print(" | ".join(columns))
    for row in rows:
        print(" | ".join("NULL" if value is None else str(value) for value in row))


arguments = [a for a in sys.argv[1:] if a != "--plan"]
if not arguments:
    sys.exit(__doc__)
path = Path(arguments[0]).resolve()
params = dict(a.split("=", 1) for a in arguments[1:])
if "year" in params:
    params["year"] = int(params["year"])

with connect() as connection:
    if "--plan" in sys.argv:
        # The large data set of the tests, with your indexes on top.
        reset(connection, "volume.sql")
        run_script(connection, "queries/order_history_indexes.sql")
        connection.execute("VACUUM ANALYZE")
        query = "EXPLAIN (ANALYZE, BUFFERS) " + statement(path, params)
        for (line,) in connection.execute(query, params or None):
            print(line)
    else:
        reset(connection)
        if path.name == "remove_duplicates.sql":
            run_script(connection, path)
            cursor = connection.execute("SELECT * FROM payments ORDER BY order_id, id")
            show([c.name for c in cursor.description], cursor.fetchall())
        else:
            show(*run_query(connection, path, **params))
