"""The journal: what was done in each plot. Every member can read it; only the author changes an entry."""
import sqlite3
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.auth import current_member
from app.db import get_db

router = APIRouter()
Db = Annotated[sqlite3.Connection, Depends(get_db)]
Member = Annotated[sqlite3.Row, Depends(current_member)]


class NewEntry(BaseModel):
    plot_id: int
    day: date
    text: str = Field(min_length=1, max_length=2000)


@router.get("/plots/{plot_id}/entries")
def list_entries(plot_id: int, db: Db, member: Member) -> list[dict]:
    rows = db.execute(
        "SELECT e.id, e.day, e.text, m.name AS author"
        " FROM entries e JOIN members m ON m.id = e.member_id"
        " WHERE e.plot_id = ? ORDER BY e.day DESC, e.id DESC",
        (plot_id,),
    ).fetchall()
    return [dict(row) for row in rows]


@router.post("/entries", status_code=201)
def add_entry(entry: NewEntry, db: Db, member: Member) -> dict:
    if db.execute("SELECT 1 FROM plots WHERE id = ?", (entry.plot_id,)).fetchone() is None:
        raise HTTPException(404, "Plot not found")
    with db:
        cursor = db.execute(
            "INSERT INTO entries (plot_id, member_id, day, text) VALUES (?, ?, ?, ?)",
            (entry.plot_id, member["id"], entry.day.isoformat(), entry.text),
        )
    return {"id": cursor.lastrowid}


@router.delete("/entries/{entry_id}", status_code=204)
def delete_entry(entry_id: int, db: Db, member: Member) -> None:
    entry = db.execute("SELECT member_id FROM entries WHERE id = ?", (entry_id,)).fetchone()
    if entry is None:
        raise HTTPException(404, "Entry not found")
    if entry["member_id"] != member["id"]:
        raise HTTPException(403, "Only the author can delete an entry")
    with db:
        db.execute("DELETE FROM entries WHERE id = ?", (entry_id,))
