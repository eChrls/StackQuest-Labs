"""MySQL helpers shared by the tests and run.py."""
import os
from pathlib import Path

import pymysql

ROOT = Path(__file__).parent
DATABASE = os.environ.get("MYSQL_DATABASE", "shop")


def connect():
    return pymysql.connect(
        host=os.environ.get("MYSQL_HOST", "mysql"),
        user=os.environ.get("MYSQL_USER", "root"),
        password=os.environ.get("MYSQL_PASSWORD", ""),
        autocommit=True,
    )


def load(connection, schema_name, rows):
    """Recreate the database with one schema and the given rows per table."""
    with connection.cursor() as cursor:
        cursor.execute(f"DROP DATABASE IF EXISTS {DATABASE}")
        cursor.execute(f"CREATE DATABASE {DATABASE}")
        cursor.execute(f"USE {DATABASE}")
        for statement in (ROOT / "schema" / schema_name).read_text().split(";"):
            if statement.strip():
                cursor.execute(statement)
        for table, values in rows.items():
            if values:
                marks = ", ".join(["%s"] * len(values[0]))
                cursor.executemany(f"INSERT INTO {table} VALUES ({marks})", values)


def run_query(connection, path):
    """Run the single query in `path` and return (column names, rows)."""
    sql = Path(path).read_text()
    code = "\n".join(line for line in sql.splitlines() if not line.strip().startswith("--")).strip()
    assert code, f"{Path(path).name} has no query yet"
    with connection.cursor() as cursor:
        cursor.execute(sql)
        return [column[0] for column in cursor.description], list(cursor.fetchall())
