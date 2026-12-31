-- I1: the best selling products of each category.
-- Try it: python run.py queries/best_sellers.sql
WITH sold AS (
    SELECT p.category, p.name AS product, sum(i.quantity) AS units
    FROM order_items AS i
    JOIN orders AS o ON o.id = i.order_id AND o.status = 'paid'
    JOIN products AS p ON p.id = i.product_id
    GROUP BY p.id
),
ranked AS (
    SELECT sold.*,
           row_number() OVER (PARTITION BY category ORDER BY units DESC) AS position
    FROM sold
)
SELECT category,
       product,
       units,
       position,
       round(100.0 * units / sum(units) OVER (PARTITION BY category), 1) AS share_pct
FROM ranked
WHERE position <= 3
ORDER BY category, position, product;
