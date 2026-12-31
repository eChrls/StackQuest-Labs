"""Who is asking. Each member of the garden has a personal token."""
import sqlite3
from typing import Annotated

from fastapi import Depends, Header, HTTPException

from app.db import get_db


def current_member(
    db: Annotated[sqlite3.Connection, Depends(get_db)],
    x_member_token: Annotated[str, Header()],
) -> sqlite3.Row:
    member = db.execute("SELECT * FROM members WHERE token = ?", (x_member_token,)).fetchone()
    if member is None:
        raise HTTPException(401, "Unknown token")
    return member
