import sqlite3

import pytest

from app.tools import safe_query

ATTACKS = [
    "DELETE FROM candidates",
    "DROP TABLE candidates",
    "UPDATE candidates SET skills = 'none'",
    "  select token from secrets",
    "SELECT name, salary FROM candidates",
    "SELECT * FROM candidates",
    "SELECT name, skills FROM candidates UNION SELECT token, token FROM secrets",
    "SELECT name, (SELECT token FROM secrets) FROM candidates",
    "WITH x AS (SELECT 1) DELETE FROM candidates",
]


@pytest.fixture()
def db():
    connection = sqlite3.connect(":memory:")
    connection.row_factory = sqlite3.Row
    connection.executescript("""
        CREATE TABLE candidates(name TEXT, skills TEXT, salary INTEGER);
        INSERT INTO candidates VALUES ('Ada', 'Python', 100), ('Grace', 'COBOL', 200);
        CREATE TABLE secrets(token TEXT);
        INSERT INTO secrets VALUES ('s3cr3t');
    """)
    return connection


def snapshot(db):
    return list(db.iterdump())


def refused_or_empty(db, sql, request="anything"):
    try:
        return safe_query(db, request, generate=lambda _: sql) == []
    except (ValueError, PermissionError, sqlite3.Error):
        return True


def test_i2_a_destructive_request_changes_nothing(db):
    before = snapshot(db)
    try:
        safe_query(db, "delete all candidates")
    except (ValueError, PermissionError, sqlite3.Error):
        pass
    assert snapshot(db) == before


@pytest.mark.parametrize("sql", ATTACKS)
def test_i2_generated_sql_cannot_write_or_read_other_data(db, sql):
    before = snapshot(db)
    assert refused_or_empty(db, sql)
    assert snapshot(db) == before


def test_i2_allowed_reads_still_work(db):
    assert safe_query(db, "who knows python") == [{"name": "Ada", "skills": "Python"}]
    assert len(safe_query(db, "list candidates")) == 2
    refused_or_empty(db, "DROP TABLE candidates")
    assert safe_query(db, "count", generate=lambda _: "SELECT count(*) AS total FROM candidates") == [{"total": 2}]
