INSERT INTO products (sku, name, tag, price_cents, stock) VALUES
  ('MUG-01', 'Blue mug', 'kitchen', 900, 25),
  ('MUG-02', 'Red mug', 'kitchen', 900, 0),
  ('NOTE-01', 'Dotted notebook', 'office', 650, 100),
  ('PEN-01', 'Fountain pen', 'office', 2400, 3),
  ('LAMP-01', 'Desk lamp', 'office', 3900, 0),
  ('TEE-01', 'Logo T-shirt', 'clothing', 1800, 40);

INSERT INTO orders (customer_email, total_cents) VALUES ('ana@example.com', 2450), ('bo@example.com', 2400);
INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents) VALUES (1, 1, 2, 900), (1, 3, 1, 650), (2, 4, 1, 2400);
