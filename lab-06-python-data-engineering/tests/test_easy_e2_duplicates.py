from datetime import datetime, timezone
from decimal import Decimal

import pytest
from sqlalchemy.exc import IntegrityError

from app.models import Payment


def test_e2_reingesting_same_events_is_idempotent(client, db, valid_payload):
    second_payload = dict(valid_payload, source_event_id="focused-2")
    records = [valid_payload, second_payload]
    first = client.post("/api/ingest", json=records)
    second = client.post("/api/ingest", json=records)
    assert first.json()["inserted"] == 2
    assert second.json()["inserted"] == 0
    assert db.query(Payment).count() == 2


def test_e2_a_repeat_inside_one_batch_is_stored_once(client, db, valid_payload):
    response = client.post("/api/ingest", json=[valid_payload, valid_payload])
    assert response.json()["inserted"] == 1
    assert db.query(Payment).count() == 1


def test_e2_the_database_itself_refuses_a_duplicate_event(client, db):
    """Several workers ingest at once, so the guarantee cannot live in one process."""
    def payment():
        return Payment(source_event_id="shared-1", merchant_id="M-1", amount=Decimal("1.00"), currency="EUR",
                       status="CAPTURED", created_at=datetime.now(timezone.utc))

    db.add(payment())
    db.commit()
    db.add(payment())
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()
