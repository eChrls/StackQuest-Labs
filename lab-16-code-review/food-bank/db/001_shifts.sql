CREATE TABLE volunteers (
  id    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  text NOT NULL,
  email text NOT NULL UNIQUE
);

CREATE TABLE shifts (
  id        integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  place     text NOT NULL,
  starts_at timestamptz NOT NULL,
  capacity  integer NOT NULL CHECK (capacity >= 0)
);
