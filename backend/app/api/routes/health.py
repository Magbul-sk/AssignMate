"""Health and public configuration endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.dependencies import get_app_settings, get_db
from app.schemas.assignment_request import (
    PROJECT_TYPE_LABELS,
    SUPPORT_TYPE_LABELS,
    PublicConfigResponse,
    StatsResponse,
)
from app.services import request_service
from app.services.file_service import ALLOWED_TYPES
from app.utils.pricing import MAX_WEIGHTAGE, MIN_WEIGHTAGE

router = APIRouter(tags=["system"])


@router.get("/health", summary="Service health check")
def health(
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> dict:
    database_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        database_ok = False
    return {
        "status": "ok" if database_ok else "degraded",
        "service": settings.app_name,
        "database": "ok" if database_ok else "unavailable",
        "email_configured": settings.email_configured,
    }


@router.get("/stats", response_model=StatsResponse, summary="Live public counters (students helped, requests)")
def public_stats(response: Response, db: Annotated[Session, Depends(get_db)]) -> StatsResponse:
    # Counted from the database on every call, so a new submission shows up straight away.
    response.headers["Cache-Control"] = "no-store"
    students, requests = request_service.public_stats(db)
    return StatsResponse(students_helped=students, requests_received=requests)


@router.get("/config", response_model=PublicConfigResponse, summary="Public, non-secret site configuration")
def public_config(settings: Annotated[Settings, Depends(get_app_settings)]) -> PublicConfigResponse:
    return PublicConfigResponse(
        app_name=settings.app_name,
        currency_code=settings.currency_code or None,
        currency_symbol=settings.currency_symbol or None,
        currency_confirmed=bool(settings.currency_code or settings.currency_symbol),
        min_weightage=MIN_WEIGHTAGE,
        max_weightage=MAX_WEIGHTAGE,
        max_upload_size_mb=settings.max_upload_size_mb,
        max_upload_files=settings.max_upload_files,
        max_total_upload_mb=round(settings.max_total_upload_bytes / (1024 * 1024), 2),
        allowed_file_types=sorted(ALLOWED_TYPES),
        whatsapp_number=settings.whatsapp_number or None,
        contact_email=settings.contact_email or None,
        support_types=SUPPORT_TYPE_LABELS,
        project_types=PROJECT_TYPE_LABELS,
    )
