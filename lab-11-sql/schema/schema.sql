-- A small online shop. An order has one or more lines; payments arrive from a payment provider.
CREATE TABLE customers (
    id         integer PRIMARY KEY,
    name       text NOT NULL,
    email      text NOT NULL,
    created_at timestamp NOT NULL DEFAULT '2024-01-01'
);

CREATE TABLE products (
    id       integer PRIMARY KEY,
    name     text NOT NULL,
    category text NOT NULL,
    price    numeric(10, 2) NOT NULL
);

CREATE TABLE orders (
    id          integer PRIMARY KEY,
    customer_id integer NOT NULL REFERENCES customers,
    status      text NOT NULL CHECK (status IN ('pending', 'paid', 'cancelled')),
    ordered_at  timestamp NOT NULL
);

CREATE TABLE order_items (
    order_id   integer NOT NULL REFERENCES orders,
    product_id integer NOT NULL REFERENCES products,
    quantity   integer NOT NULL CHECK (quantity > 0),
    unit_price numeric(10, 2) NOT NULL,
    PRIMARY KEY (order_id, product_id)
);

-- One order can be paid in several parts. Cash payments have no provider reference.
CREATE TABLE payments (
    id           integer PRIMARY KEY,
    order_id     integer NOT NULL REFERENCES orders,
    amount       numeric(10, 2) NOT NULL,
    status       text NOT NULL CHECK (status IN ('captured', 'failed')),
    provider_ref text,
    received_at  timestamp NOT NULL
);

CREATE TABLE refunds (
    id           integer PRIMARY KEY,
    payment_id   integer NOT NULL REFERENCES payments,
    amount       numeric(10, 2) NOT NULL,
    status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'done')),
    worker       text,
    requested_at timestamp NOT NULL
);
