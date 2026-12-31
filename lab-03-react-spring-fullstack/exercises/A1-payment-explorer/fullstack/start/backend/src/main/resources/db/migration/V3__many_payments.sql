-- A year of activity of two large merchants.
INSERT INTO merchant VALUES ('M4', 'Harbor Foods', true), ('M5', 'Summit Supplies', true);
INSERT INTO payment
SELECT ('00000000-0000-0000-0001-' || lpad(n::text, 12, '0'))::uuid,
       CASE WHEN n % 3 = 0 THEN 'M5' ELSE 'M4' END,
       (n % 500) + 0.50,
       (ARRAY['CAPTURED', 'CAPTURED', 'CAPTURED', 'PENDING', 'FAILED', 'REFUNDED'])[1 + n % 6],
       timestamptz '2025-01-01T00:00:00Z' + (n / 2) * interval '17 minutes',
       (ARRAY['Invoice', 'Subscription', 'Deposit', 'Order'])[1 + n % 4] || ' ' || n
FROM generate_series(1, 30000) AS n;
