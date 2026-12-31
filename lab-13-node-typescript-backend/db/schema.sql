CREATE TABLE products (
  id          serial PRIMARY KEY,
  sku         text NOT NULL UNIQUE,
  name        text NOT NULL,
  tag         text NOT NULL,
  price_cents integer NOT NULL,
  stock       integer NOT NULL
);

CREATE TABLE orders (
  id             serial PRIMARY KEY,
  customer_email text NOT NULL,
  status         text NOT NULL DEFAULT 'confirmed',
  total_cents    integer NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  id               serial PRIMARY KEY,
  order_id         integer NOT NULL REFERENCES orders (id),
  product_id       integer NOT NULL REFERENCES products (id),
  quantity         integer NOT NULL,
  unit_price_cents integer NOT NULL
);

CREATE INDEX order_items_order_id ON order_items (order_id);
