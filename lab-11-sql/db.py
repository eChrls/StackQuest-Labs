"""PostgreSQL helpers shared by the tests and run.py."""
import os
import re
from pathlib import Path

import psycopg

ROOT = Path(__file__).parent
URL = os.environ.get("DATABASE_URL", "postgresql://shop:shop_test@postgres:5432/shop")


def connect(autocommit=True, lock_timeout="5s"):
    # ClientCursor sends the values inside the statement, so EXPLAIN plans the real query.
    return psycopg.connect(URL, autocommit=autocommit, cursor_factory=psycopg.ClientCursor,
                           options=f"-c lock_timeout={lock_timeout} -c statement_timeout=60s")


def reset(connection, data="seed.sql", rows=None):
    """Empty the database, create the tables and load a data file, or the given rows per table."""
    connection.execute("DROP SCHEMA public CASCADE")
    connection.execute("CREATE SCHEMA public")
    connection.execute((ROOT / "schema" / "schema.sql").read_text())
    if rows is None:
        connection.execute((ROOT / "schema" / data).read_text())
        return
    for table, values in rows.items():
        if values:
            columns, *records = values
            marks = ", ".join(["%s"] * len(columns))
            with connection.cursor() as cursor:
                cursor.executemany(f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({marks})", records)


def has_code(sql):
    return any(line.strip() and not line.strip().startswith("--") for line in sql.splitlines())


def statement(path, params):
    """Read a query file and turn each :name into a bound parameter."""
    sql = (ROOT / path).read_text()
    assert has_code(sql), f"{Path(path).name} has no query yet"
    if params:
        sql = re.sub(r"(?<![:\w]):([a-z_]+)", r"%(\1)s", sql.replace("%", "%%"))
    return sql


def run_query(connection, path, **params):
    """Run the single query in `path` and return (column names, rows)."""
    cursor = connection.execute(statement(path, params), params or None)
    return [column.name for column in cursor.description], cursor.fetchall()


def run_script(connection, path):
    """Run every statement in `path`. An empty file does nothing."""
    sql = (ROOT / path).read_text()
    if has_code(sql):
        connection.execute(sql)
