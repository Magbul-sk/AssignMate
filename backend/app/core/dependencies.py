"""FastAPI dependencies that read shared objects from the application state."""

from __future__ import annotations

from collections.abc import Iterator
from typing import TYPE_CHECKING

from fastapi import Request
from sqlalchemy.orm import Session

from app.core.config import Settings

if TYPE_CHECKING:
    from app.services.email_service import EmailService


def get_app_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_db(request: Request) -> Iterator[Session]:
    session: Session = request.app.state.session_factory()
    try:
        yield session
    finally:
        session.close()


def get_email_service(request: Request) -> EmailService:
    return request.app.state.email_service
