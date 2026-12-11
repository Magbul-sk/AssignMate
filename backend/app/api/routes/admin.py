"""Token-protected administration endpoints (disabled unless ADMIN_API_TOKEN is set)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.dependencies import get_app_settings, get_db, get_email_service
from app.core.security import require_admin_token
from app.models.assignment_request import EmailStatus
from app.schemas.assignment_request import RetryResult
from app.services import request_service
from app.services.email_service import EmailService

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin_token)])


@router.post("/notifications/retry", response_model=RetryResult, summary="Retry failed email notifications")
async def retry_notifications(
    settings: Annotated[Settings, Depends(get_app_settings)],
    db: Annotated[Session, Depends(get_db)],
    email_service: Annotated[EmailService, Depends(get_email_service)],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> RetryResult:
    processed, fully_sent = await run_in_threadpool(
        request_service.retry_failed_notifications,
        db,
        settings=settings,
        email_service=email_service,
        limit=limit,
    )
    return RetryResult(
        processed=len(processed),
        fully_sent=fully_sent,
        still_failing=sum(1 for r in processed if r.email_status != EmailStatus.SENT),
        references=[r.reference_number for r in processed],
    )
