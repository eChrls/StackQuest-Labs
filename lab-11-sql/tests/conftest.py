import pytest

from db import connect


@pytest.fixture()
def db():
    with connect() as connection:
        yield connection
