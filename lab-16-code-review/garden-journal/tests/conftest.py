import os
import tempfile

# Before importing the application: the folder of the data is read once.
os.environ["JOURNAL_DATA"] = tempfile.mkdtemp(prefix="journal-")

import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import app

ANA = {"x-member-token": "token-ana"}
BEN = {"x-member-token": "token-ben"}


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        connection = db.connect()
        with connection:
            tables = [r["name"] for r in connection.execute("SELECT name FROM sqlite_master WHERE type = 'table'")]
            connection.execute("PRAGMA foreign_keys = OFF")
            for table in tables:
                connection.execute(f"DELETE FROM {table}")
            connection.execute("INSERT INTO members VALUES (1, 'Ana', 'token-ana'), (2, 'Ben', 'token-ben')")
            connection.execute("INSERT INTO plots VALUES (1, 'Tomatoes'), (2, 'Herbs')")
        connection.close()
        yield test_client


@pytest.fixture()
def entry_id(client):
    """An entry of Ana in plot 1."""
    body = {"plot_id": 1, "day": "2026-04-02", "text": "Planted 12 seedlings"}
    return client.post("/entries", json=body, headers=ANA).json()["id"]
