-- Sample data for run.py. Everything is calculated from the row number, so it is always the same.
INSERT INTO customers (id, name, email) VALUES
    (1, 'Ada Byrne', 'ada@example.com'),
    (2, 'Bruno Costa', 'Bruno.Costa@example.com'),
    (3, 'Chen Wei', 'chen@example.com'),
    (4, 'Dana Okafor', 'dana@example.com'),
    (5, 'Elif Demir', 'elif@example.com'),
    (6, 'Farid Haddad', 'farid@example.com'),
    (7, 'Grace Kim', 'grace@example.com'),
    (8, 'Hugo Silva', 'hugo@example.com');   -- Hugo never orders.

INSERT INTO products (id, name, category, price) VALUES
    (1, 'Keyboard', 'Computing', 45.00), (2, 'Mouse', 'Computing', 20.00),
    (3, 'Monitor', 'Computing', 160.00), (4, 'Webcam', 'Computing', 55.00),
    (5, 'Desk lamp', 'Office', 30.00), (6, 'Notebook', 'Office', 4.50),
    (7, 'Chair', 'Office', 120.00), (8, 'Whiteboard', 'Office', 65.00);

-- 60 orders from January to early August 2026, none in April.
INSERT INTO orders (id, customer_id, status, ordered_at)
SELECT n,
       1 + n % 7,
       CASE WHEN n % 11 = 0 THEN 'cancelled' WHEN n % 13 = 0 THEN 'pending' ELSE 'paid' END,
       timestamp '2026-01-03 09:00'
           + make_interval(days => n * 3 + CASE WHEN n * 3 >= 87 THEN 33 ELSE 0 END, hours => n % 9)
FROM generate_series(1, 60) AS n;

INSERT INTO order_items (order_id, product_id, quantity, unit_price)
SELECT o.id, p.id, 1 + (o.id + p.id) % 3, p.price
FROM orders AS o
JOIN products AS p ON p.id IN (1 + o.id % 8, 1 + (o.id * 3 + 1) % 8);

-- One captured payment per paid order; every fifth order is paid in two parts.
INSERT INTO payments (id, order_id, amount, status, provider_ref, received_at)
SELECT o.id * 10, o.id,
       CASE WHEN o.id % 5 = 0 THEN t.total - round(t.total / 2, 2) ELSE t.total END,
       'captured',
       CASE WHEN o.id % 9 = 0 THEN NULL ELSE 'PSP-' || o.id END,
       o.ordered_at + interval '5 minutes'
FROM orders AS o
JOIN (SELECT order_id, sum(quantity * unit_price) AS total FROM order_items GROUP BY order_id) AS t
  ON t.order_id = o.id
WHERE o.status = 'paid';

INSERT INTO payments (id, order_id, amount, status, provider_ref, received_at)
SELECT o.id * 10 + 1, o.id, round(t.total / 2, 2), 'captured', 'PSP-' || o.id || '-B', o.ordered_at + interval '6 minutes'
FROM orders AS o
JOIN (SELECT order_id, sum(quantity * unit_price) AS total FROM order_items GROUP BY order_id) AS t
  ON t.order_id = o.id
WHERE o.status = 'paid' AND o.id % 5 = 0;

-- Some attempts failed first, and some provider callbacks arrived twice.
INSERT INTO payments (id, order_id, amount, status, provider_ref, received_at)
SELECT id + 2, order_id, amount, 'failed', provider_ref || '-F', received_at - interval '1 minute'
FROM payments WHERE id % 70 = 0 AND provider_ref IS NOT NULL;

INSERT INTO payments (id, order_id, amount, status, provider_ref, received_at)
SELECT id + 3, order_id, amount, status, provider_ref, received_at + interval '30 seconds'
FROM payments WHERE id IN (30, 170, 290);

INSERT INTO refunds (id, payment_id, amount, requested_at)
SELECT n, n * 40, 10.00, timestamp '2026-07-20 10:00' + make_interval(mins => n)
FROM generate_series(1, 8) AS n
WHERE EXISTS (SELECT 1 FROM payments WHERE id = n * 40);
