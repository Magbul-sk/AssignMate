"""Scheduled jobs called by Vercel Cron (see "crons" in vercel.json).

On a normal server the backend resends missed emails itself on a timer. On Vercel nothing runs between requests,
so Vercel Cron calls this endpoint instead. It is protected by CRON_SECRET: Vercel sends
"Authorization: Bearer <CRON_SECRET>" with every cron request. Without CRON_SECRET the endpoint does not exist.
"""

from __future__ import annotations

import hmac
from typing import Annotated

from fastapi import APIRouter, Depends, Header
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.dependencies import get_app_settings, get_db, get_email_service
from app.core.exceptions import AppError
from app.services import request_service
from app.services.email_service import EmailService


def require_cron_secret(
    authorization: Annotated[str | None, Header()] = None,
    settings: Settings = Depends(get_app_settings),
) -> None:
    if not settings.cron_secret:
        raise AppError("Not found.", status_code=404, code="not_found")
    expected = f"Bearer {settings.cron_secret}"
    if not authorization or not hmac.compare_digest(authorization.encode(), expected.encode()):
        raise AppError("Unauthorized.", status_code=401, code="unauthorized")


router = APIRouter(prefix="/cron", tags=["cron"], include_in_schema=False, dependencies=[Depends(require_cron_secret)])


@router.get("/resend-emails")
async def resend_emails(
    settings: Annotated[Settings, Depends(get_app_settings)],
    db: Annotated[Session, Depends(get_db)],
    email_service: Annotated[EmailService, Depends(get_email_service)],
) -> dict:
    """Resend notification emails that did not go out (same rules as the automatic retry on a normal server)."""
    resent = await run_in_threadpool(
        request_service.resend_due_notifications, db, settings=settings, email_service=email_service
    )
    return {"processed": len(resent), "references": [r.reference_number for r in resent]}
