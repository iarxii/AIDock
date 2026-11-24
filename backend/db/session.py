import os
import logging
from sqlalchemy import event
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@db:5432/aidock")

db_logger = logging.getLogger("aidock.db_audit")

engine = create_async_engine(DATABASE_URL, echo=False)

@event.listens_for(engine.sync_engine, "begin")
def log_begin(conn):
    db_logger.info("AUDIT: DB Transaction - BEGIN")

@event.listens_for(engine.sync_engine, "commit")
def log_commit(conn):
    db_logger.info("AUDIT: DB Transaction - COMMIT (Success)")

@event.listens_for(engine.sync_engine, "rollback")
def log_rollback(conn):
    db_logger.warning("AUDIT: DB Transaction - ROLLBACK (Failed/Aborted)")

AsyncSessionLocal = sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)

async def init_db():
    try:
        url = DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")
        import asyncpg
        import asyncio
        conn = await asyncio.wait_for(asyncpg.connect(url), timeout=3.0)
        try:
            await conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
        finally:
            await conn.close()
        db_logger.info("Database initialized successfully (vector extension verified)")
    except Exception as e:
        db_logger.warning(f"Database initialization deferred (DB unreachable): {e}")

