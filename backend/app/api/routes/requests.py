"""Assignment request endpoints."""

from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.dependencies import get_app_settings, get_db, get_email_service
from app.core.exceptions import AppError
from app.core.security import check_spam_signals, enforce_submission_rate_limit, honeypot_filled
from app.models.assignment_request import AssignmentRequest, EmailStatus
from app.schemas.assignment_request import (
    AssignmentRequestCreate,
    RequestStatusResponse,
    SubmissionResponse,
    UploadedFileOut,
)
from app.services import file_service, request_service
from app.services.email_service import EmailService
from app.utils.pricing import calculate_estimated_price
from app.utils.reference_generator import generate_reference

logger = logging.getLogger("assignmate.api.requests")
router = APIRouter(prefix="/requests", tags=["requests"])

_REFERENCE_PATTERN = re.compile(r"^AM-\d{8}-[A-Z0-9]{6}$")


def _parse_form(
    full_name: Annotated[str, Form()],
    email: Annotated[str, Form()],
    country_code: Annotated[str, Form()],
    whatsapp_number: Annotated[str, Form()],
    subject: Annotated[str, Form()],
    weightage: Annotated[str, Form()],
    submission_date: Annotated[str, Form()],
    submission_time: Annotated[str, Form()],
    project_type: Annotated[str, Form()],
    assignment_description: Annotated[str, Form()],
    support_types: Annotated[list[str], Form()],
    accepted_terms: Annotated[str, Form()],
    assignment_title: Annotated[str | None, Form()] = None,
    additional_notes: Annotated[str | None, Form()] = None,
) -> AssignmentRequestCreate:
    """Collect multipart fields and validate them with the Pydantic schema."""
    raw = {
        "full_name": full_name,
        "email": email,
        "country_code": country_code,
        "whatsapp_number": whatsapp_number,
        "subject": subject,
        "assignment_title": assignment_title or None,
        "weightage": weightage,
        "submission_date": submission_date,
        "submission_time": submission_time,
        "project_type": project_type,
        "support_types": support_types,
        "assignment_description": assignment_description,
        "additional_notes": additional_notes or None,
        "accepted_terms": accepted_terms,
    }
    try:
        return AssignmentRequestCreate.model_validate(raw)
    except ValidationError as exc:
        raise RequestValidationError(
            [{**err, "loc": ("body", *err["loc"])} for err in exc.errors(include_url=False)]
        ) from None


def _to_submission_response(req: AssignmentRequest, settings: Settings) -> SubmissionResponse:
    return SubmissionResponse(
        reference_number=req.reference_number,
        created_at=req.created_at,
        weightage=req.weightage,
        estimated_price=req.estimated_price,
        currency_code=settings.currency_code or None,
        currency_symbol=settings.currency_symbol or None,
        uploaded_files=[
            UploadedFileOut(name=f["original_name"], size_bytes=f["size_bytes"]) for f in req.uploaded_files
        ],
        email_status=req.email_status,
        admin_notified=req.admin_email_sent_at is not None,
        confirmation_email_sent=req.student_email_sent_at is not None,
        message=request_service.submission_message(req),
    )


def _fake_submission_response(data: AssignmentRequestCreate, settings: Settings) -> SubmissionResponse:
    """A normal-looking reply for spam bots. Nothing is stored and no email is sent."""
    now = datetime.now(timezone.utc)
    fake = AssignmentRequest(
        reference_number=generate_reference(now),
        created_at=now,
        weightage=data.weightage,
        estimated_price=calculate_estimated_price(data.weightage),
        uploaded_files=[],
        email_status=EmailStatus.PENDING,
    )
    return _to_submission_response(fake, settings)


@router.post(
    "",
    response_model=SubmissionResponse,
    status_code=201,
    dependencies=[Depends(enforce_submission_rate_limit)],
    summary="Submit a new assignment support request (multipart/form-data)",
)
async def create_request(
    request: Request,
    background_tasks: BackgroundTasks,
    data: Annotated[AssignmentRequestCreate, Depends(_parse_form)],
    settings: Annotated[Settings, Depends(get_app_settings)],
    db: Annotated[Session, Depends(get_db)],
    email_service: Annotated[EmailService, Depends(get_email_service)],
    files: Annotated[list[UploadFile] | None, File()] = None,
    company_website: Annotated[str | None, Form()] = None,  # honeypot - humans never see it
    form_elapsed_seconds: Annotated[float | None, Form()] = None,
) -> SubmissionResponse:
    if honeypot_filled(company_website):
        # A bot filled the hidden field. Pretend it worked (so it doesn't try again) but save and send nothing.
        logger.warning("Honeypot triggered - submission discarded")
        return _fake_submission_response(data, settings)
    check_spam_signals(form_elapsed_seconds, settings)

    incoming: list[file_service.IncomingFile] = []
    for upload in files or []:
        if not upload.filename:
            continue
        if len(incoming) >= settings.max_upload_files:
            raise AppError(f"You can upload up to {settings.max_upload_files} documents.", status_code=422)
        # Read at most limit+1 bytes so oversized files are detected without loading them fully.
        content = await upload.read(settings.max_upload_size_bytes + 1)
        incoming.append(
            file_service.IncomingFile(upload.filename, upload.content_type or "", content)
        )
        await upload.close()

    req = await run_in_threadpool(
        request_service.create_request,
        db,
        data,
        incoming,
        settings=settings,
    )
    # The request is saved. Now the emails. A failed send is logged and recorded, never shown as an error.
    if settings.email_configured:
        send_args = (request.app.state.session_factory, req.id, settings, email_service)
        if settings.email_send_mode == "inline":
            # Vercel: work after the response is not guaranteed to run, so send now (takes a few seconds).
            await run_in_threadpool(request_service.notify_in_background, *send_args)
            await run_in_threadpool(db.refresh, req)
        else:
            # Normal server: send AFTER the response, so the student doesn't wait for Gmail.
            background_tasks.add_task(request_service.notify_in_background, *send_args)
    return _to_submission_response(req, settings)


@router.get(
    "/{reference_number}",
    response_model=RequestStatusResponse,
    summary="Look up the status of a request (no personal details are returned)",
)
def get_request_status(
    reference_number: str,
    settings: Annotated[Settings, Depends(get_app_settings)],
    db: Annotated[Session, Depends(get_db)],
) -> RequestStatusResponse:
    reference = reference_number.strip().upper()
    if not _REFERENCE_PATTERN.match(reference):
        raise AppError("Request not found.", status_code=404, code="not_found")
    req = request_service.get_by_reference(db, reference)
    if req is None:
        raise AppError("Request not found.", status_code=404, code="not_found")
    return RequestStatusResponse(
        reference_number=req.reference_number,
        status=req.status,
        created_at=req.created_at,
        estimated_price=req.estimated_price,
        currency_code=req.currency,
        documents_received=len(req.uploaded_files),
    )
