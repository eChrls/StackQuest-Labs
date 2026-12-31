-- A1: the last orders of one customer in one year, for the support screen.
-- :email and :year are parameters. See the plan on a large data set with:
--   python run.py --plan queries/order_history.sql email=customer7@example.com year=2025
SELECT o.id AS order_id, o.ordered_at, o.status
FROM orders AS o
JOIN customers AS c ON c.id = o.customer_id
WHERE lower(c.email) = lower(:email)
  AND extract(year FROM o.ordered_at) = :year
ORDER BY o.ordered_at DESC, o.id DESC
LIMIT 20;
