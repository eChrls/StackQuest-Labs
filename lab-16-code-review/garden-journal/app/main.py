from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import db, entries


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    yield


app = FastAPI(title="Community garden journal", lifespan=lifespan)
app.include_router(entries.router)
