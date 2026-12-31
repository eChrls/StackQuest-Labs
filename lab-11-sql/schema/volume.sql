-- A shop with history, for the indexing ticket: 20,000 customers and 300,000 orders from 2024 to 2026.
-- The data is on an SSD: reading a page at random costs little more than reading the next one.
SET random_page_cost = 1.1;

INSERT INTO customers (id, name, email)
SELECT n, 'Customer ' || n, 'customer' || n || '@example.com' FROM generate_series(1, 20000) AS n;

-- Customer 7 is a company account with about a third of all orders.
INSERT INTO orders (id, customer_id, status, ordered_at)
SELECT n,
       CASE WHEN n % 3 = 0 THEN 7 ELSE 100 + (n * 997) % 19000 END,
       CASE WHEN n % 11 = 0 THEN 'cancelled' ELSE 'paid' END,
       timestamp '2024-01-01' + n * interval '315 seconds'
FROM generate_series(1, 300000) AS n;

-- Customer 8 ordered five times, early in 2025.
INSERT INTO orders (id, customer_id, status, ordered_at)
SELECT 300000 + n, 8, 'paid', timestamp '2025-01-05' + n * interval '1 day' FROM generate_series(1, 5) AS n;
