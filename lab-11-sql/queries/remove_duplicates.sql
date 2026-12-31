-- I2: remove the payments that were recorded twice, and stop it from happening again.
-- Try it: python run.py queries/remove_duplicates.sql
DELETE FROM payments
WHERE id NOT IN (
    SELECT min(id)
    FROM payments
    GROUP BY provider_ref
);
