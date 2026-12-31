-- A2: a refund worker takes the next request of the queue. :worker is its name.
-- It runs as one statement inside the worker's transaction, which stays open while the money is sent.
-- Try it: python run.py queries/claim_refund.sql worker=ana
UPDATE refunds
SET status = 'processing',
    worker = :worker
WHERE id = (
    SELECT id
    FROM refunds
    WHERE status = 'pending'
    ORDER BY requested_at
    LIMIT 1
)
RETURNING id AS refund_id;
