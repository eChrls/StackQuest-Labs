-- The books of the payment provider. It stands for a system outside this application:
-- every row is money taken from a customer.
CREATE TABLE provider_charge (reference varchar(40) PRIMARY KEY, payment_id uuid NOT NULL, amount numeric(12,2) NOT NULL, created_at timestamptz NOT NULL);

INSERT INTO payment VALUES
('00000000-0000-0000-0000-000000000021', 'M2', 35.00, 'PENDING', '2026-01-17T10:00:00Z', 'Gift box'),
('00000000-0000-0000-0000-000000000022', 'M2', 45.00, 'PENDING', '2026-01-18T10:00:00Z', 'Annual plan'),
('00000000-0000-0000-0000-000000000023', 'M2', 55.00, 'PENDING', '2026-01-19T10:00:00Z', 'Workshop seat');
