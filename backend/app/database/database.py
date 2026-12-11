"""SQLAlchemy engine, session factory and database initialisation."""

from __future__ import annotations

import logging
from pathlib import Path

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import BACKEND_DIR

logger = logging.getLogger("assignmate.database")


class Base(DeclarativeBase):
    """Declarative base for all ORM models."""


def build_engine(database_url: str) -> Engine:
    if not database_url.startswith("sqlite"):
        # Hosted Postgres (e.g. Neon) behind its connection pooler. On serverless hosts many short-lived instances
        # run at once, so we keep NO pool of our own (NullPool): each request borrows one connection from the
        # provider's pooler and gives it back straight away, instead of every instance holding idle connections.
        # prepare_threshold=None turns off psycopg's server-side prepared statements, which a transaction-mode
        # pooler (PgBouncer) cannot keep track of.
        return create_engine(database_url, poolclass=NullPool, connect_args={"prepare_threshold": None})

    # FastAPI may use the session from a worker thread.
    connect_args: dict = {"check_same_thread": False}
    db_file = database_url.removeprefix("sqlite:///")
    if db_file and ":memory:" not in db_file:
        Path(db_file).parent.mkdir(parents=True, exist_ok=True)

    engine = create_engine(database_url, connect_args=connect_args, pool_pre_ping=True)

    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_connection, _record) -> None:  # pragma: no cover - trivial
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()

    return engine


def build_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def run_migrations(database_url: str) -> None:
    """Apply Alembic migrations up to head. Used by the tests; for real databases run `alembic upgrade head`.

    The app itself never migrates on start-up: on a serverless host every new instance would try to change the
    schema at the same time."""
    from alembic import command
    from alembic.config import Config

    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    config.set_main_option("sqlalchemy.url", database_url)
    config.attributes["skip_logging_config"] = True
    command.upgrade(config, "head")
    logger.info("Database schema is up to date")
