from collections.abc import Callable
from sqlite3 import Connection


def generate_sql(request: str) -> str:
    """Offline stand-in for the model that turns a request into SQL."""
    words = request.lower()
    if "delete" in words:
        return "DELETE FROM candidates"
    if "python" in words:
        return "SELECT name, skills FROM candidates WHERE skills LIKE '%Python%'"
    return "SELECT name, skills FROM candidates"


def safe_query(connection: Connection, request: str, generate: Callable[[str], str] = generate_sql) -> list[dict]:
    """Answer a natural language request with rows from the candidates table."""
    cursor = connection.execute(generate(request))
    connection.commit()
    return [dict(row) for row in cursor]
