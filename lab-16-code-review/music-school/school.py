"""Applies the migrations and runs the queries of the school."""
import os
import re
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

ROOT = Path(__file__).parent
URL = os.environ.get("DATABASE_URL", "postgresql://school:school_dev@postgres:5432/school")


def connect():
    return psycopg.connect(URL, autocommit=True, row_factory=dict_row)


def migrate(connection, first=1, last=None):
    """Applies the files of migrations/ in order, each one in its own transaction."""
    for path in sorted((ROOT / "migrations").glob("*.sql")):
        if first <= int(path.name[:3]) <= (last or 999):
            with connection.transaction():
                connection.execute(path.read_text())


def run(connection, name, **params):
    """Runs queries/<name>.sql and returns its rows. Each :name of the file is a parameter."""
    sql = (ROOT / "queries" / f"{name}.sql").read_text().replace("%", "%%")
    return connection.execute(re.sub(r"(?<![:\w]):([a-z_]+)", r"%(\1)s", sql), params).fetchall()
