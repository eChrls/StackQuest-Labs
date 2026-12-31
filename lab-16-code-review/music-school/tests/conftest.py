import pytest

import school


@pytest.fixture()
def empty():
    with school.connect() as connection:
        connection.execute("DROP SCHEMA public CASCADE")
        connection.execute("CREATE SCHEMA public")
        yield connection


@pytest.fixture()
def db(empty):
    """The whole schema, three teachers and three students."""
    school.migrate(empty)
    empty.execute("INSERT INTO teachers (name, rate_cents) VALUES ('Clara', 2000), ('Pau', 3000), ('Rosa', 2500)")
    empty.execute("INSERT INTO students (name) VALUES ('Aina'), ('Biel'), ('Nora')")
    return empty
