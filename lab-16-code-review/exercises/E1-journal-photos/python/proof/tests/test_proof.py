"""One proof per problem of review.yaml. Never copied to a session."""
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import db
from app.db import DATA_DIR
from app.main import app
from tests.conftest import ANA, BEN

PHOTO = b"\xff\xd8\xff\xe0 a small photo"


def upload(client, entry_id, name="a.jpg"):
    return client.post(f"/entries/{entry_id}/photos", params={"filename": name}, content=PHOTO, headers=ANA)


def test_problem_1_a_file_name_cannot_overwrite_the_database(client, entry_id):
    database = DATA_DIR / "journal.db"
    before = database.read_bytes()[:16]
    try:
        upload(client, entry_id, "../../journal.db")
        assert database.read_bytes()[:16] == before
    finally:
        if database.read_bytes()[:16] != before:
            database.unlink()


def test_problem_2_nobody_deletes_the_photos_of_others(client, entry_id):
    photo = upload(client, entry_id).json()
    assert client.delete(photo["url"], headers=BEN).status_code == 403


def test_problem_3_a_photo_that_was_not_written_is_not_accepted(client, entry_id, monkeypatch):
    def full(*_):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(Path, "write_bytes", full)
    assert upload(TestClient(app, raise_server_exceptions=False), entry_id).status_code >= 500
    assert client.get("/plots/1/entries", headers=ANA).json()[0]["photos"] == 0


def test_problem_4_the_journal_does_not_read_every_photo_for_each_entry(client, monkeypatch):
    queries = []
    connect = db.connect

    def traced():
        connection = connect()
        connection.set_trace_callback(queries.append)
        return connection

    for day in range(1, 21):
        client.post("/entries", json={"plot_id": 1, "day": f"2026-04-{day:02}", "text": "Watered"}, headers=ANA)
    monkeypatch.setattr(db, "connect", traced)
    assert len(client.get("/plots/1/entries", headers=ANA).json()) == 20
    assert len([q for q in queries if q.startswith("SELECT")]) <= 3
    connection = connect()
    plan = " ".join(row["detail"] for row in connection.execute("EXPLAIN QUERY PLAN SELECT count(*) FROM photos WHERE entry_id = 1"))
    connection.close()
    assert "INDEX" in plan


def test_problem_5_ten_photos_at_most(client, entry_id):
    assert [upload(client, entry_id, f"{n}.jpg").status_code for n in range(11)] == [201] * 10 + [409]
