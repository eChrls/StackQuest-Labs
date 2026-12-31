from app.models import Payment


def test_e1_invalid_dataset_row_is_rejected(client, db):
    response = client.post("/api/ingest")
    assert response.status_code == 200
    assert response.json() == {"accepted": 5, "rejected": 1, "inserted": 5}
    assert db.query(Payment).count() == 5


def test_e1_a_missing_or_null_amount_is_never_invented(client, db, valid_payload):
    without_amount = {key: value for key, value in valid_payload.items() if key != "amount"}
    null_amount = dict(valid_payload, source_event_id="focused-null", amount=None)
    zero_amount = dict(valid_payload, source_event_id="focused-zero", amount="0.00")

    response = client.post("/api/ingest", json=[without_amount, null_amount, zero_amount])

    assert response.json() == {"accepted": 1, "rejected": 2, "inserted": 1}
    assert [payment.source_event_id for payment in db.query(Payment)] == ["focused-zero"]
