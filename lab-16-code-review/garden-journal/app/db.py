"""SQLite storage: one file, one connection per request."""
import os
import sqlite3
from pathlib import Path

DATA_DIR = Path(os.environ.get("JOURNAL_DATA", "data"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    token TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS plots (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY,
    plot_id INTEGER NOT NULL REFERENCES plots (id),
    member_id INTEGER NOT NULL REFERENCES members (id),
    day TEXT NOT NULL,
    text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS entries_by_plot ON entries (plot_id, day);
"""


def connect():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATA_DIR / "journal.db", check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def init():
    connection = connect()
    connection.executescript(SCHEMA)
    connection.close()


def get_db():
    """Connection of a request. Whoever writes opens its transaction with `with db:`."""
    connection = connect()
    try:
        yield connection
    finally:
        connection.close()
