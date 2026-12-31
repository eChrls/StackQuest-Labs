import pytest

from db import connect


@pytest.fixture()
def connection():
    link = connect()
    try:
        yield link
    finally:
        link.close()
