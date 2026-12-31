-- E2: paid sales for each month of the first half of 2026.
-- Try it: python run.py queries/monthly_sales.sql
SELECT to_char(o.ordered_at, 'YYYY-MM') AS month,
       count(*) AS orders,
       sum(i.quantity * i.unit_price) AS revenue,
       round(avg(i.quantity * i.unit_price), 2) AS average_order_value
FROM orders AS o
JOIN order_items AS i ON i.order_id = o.id
WHERE o.status = 'paid'
  AND o.ordered_at BETWEEN '2026-01-01' AND '2026-06-30'
GROUP BY 1
ORDER BY 1;
