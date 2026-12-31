-- E1: one row per customer with their number of orders and the money received from them.
-- Try it: python run.py queries/customer_balances.sql
SELECT c.id AS customer_id,
       c.name,
       count(o.id) AS order_count,
       sum(p.amount) AS paid_total
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.id
JOIN payments AS p ON p.order_id = o.id
WHERE o.status <> 'cancelled'
  AND p.status = 'captured'
GROUP BY c.id, c.name
ORDER BY c.id;
