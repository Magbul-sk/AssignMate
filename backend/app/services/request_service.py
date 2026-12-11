"""Business logic for assignment requests: persistence, pricing, notifications, retries."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.core.exceptions import AppError
from app.models.assignment_request import AssignmentRequest, EmailStatus
from app.schemas.assignment_request import AssignmentRequestCreate
from app.services import file_service
from app.services.email_service import EmailService
from app.utils.pricing import ADDITIONAL_AMOUNT, calculate_estimated_price
from app.utils.reference_generator import generate_unique_reference

logger = logging.getLogger("assignmate.requests")

MAX_REFERENCE_RETRIES = 3


def _reference_exists(db: Session, reference: str) -> bool:
    return db.scalar(select(AssignmentRequest.id).where(AssignmentRequest.reference_number == reference)) is not None


def get_by_reference(db: Session, reference: str) -> AssignmentRequest | None:
    return db.scalar(select(AssignmentRequest).where(AssignmentRequest.reference_number == reference))


def _compute_email_status(req: AssignmentRequest, settings: Settings) -> str:
    admin_ok = req.admin_email_sent_at is not None
    student_ok = req.student_email_sent_at is not None
    if admin_ok and student_ok:
        return EmailStatus.SENT
    if admin_ok or student_ok:
        return EmailStatus.PARTIAL
    if not settings.email_configured:
        return EmailStatus.NOT_CONFIGURED
    return EmailStatus.FAILED


def notify(db: Session, req: AssignmentRequest, email_service: EmailService, settings: Settings) -> AssignmentRequest:
    """Send whichever notifications have not yet been delivered and record the outcome."""
    result = email_service.send_notifications(
        req,
        send_admin=req.admin_email_sent_at is None,
        send_student=req.student_email_sent_at is None,
    )
    now = datetime.now(timezone.utc)
    if result.admin_sent:
        req.admin_email_sent_at = now
    if result.student_sent:
        req.student_email_sent_at = now
    req.email_attempts = (req.email_attempts or 0) + 1
    req.last_email_error = "; ".join(result.errors)[:500] or None
    req.email_status = _compute_email_status(req, settings)
    db.commit()
    db.refresh(req)
    return req


def create_request(
    db: Session,
    data: AssignmentRequestCreate,
    files: list[file_service.IncomingFile],
    *,
    settings: Settings,
) -> AssignmentRequest:
    """Validate files and save the request. Emails are sent afterwards by ``notify_in_background``."""
    validated_files = file_service.validate_files(files, settings)
    estimated_price = calculate_estimated_price(data.weightage)  # never trust a client price

    for attempt in range(MAX_REFERENCE_RETRIES):
        reference = generate_unique_reference(lambda ref: _reference_exists(db, ref))
        stored = file_service.store_files(reference, validated_files, settings)
        req = AssignmentRequest(
            reference_number=reference,
            full_name=data.full_name,
            email=str(data.email),
            country_code=data.country_code,
            whatsapp_number=data.whatsapp_number,
            subject=data.subject,
            assignment_title=data.assignment_title,
            weightage=data.weightage,
            submission_date=data.submission_date,
            submission_time=data.submission_time,
            project_type=data.project_type.value,
            support_types=[s.value for s in data.support_types],
            assignment_description=data.assignment_description,
            additional_notes=data.additional_notes,
            additional_amount=ADDITIONAL_AMOUNT,
            estimated_price=estimated_price,
            currency=settings.currency_code or None,
            uploaded_files=stored,
            status="received",
            # PENDING = an email will be attempted right after the response is sent.
            email_status=EmailStatus.PENDING if settings.email_configured else EmailStatus.NOT_CONFIGURED,
        )
        db.add(req)
        try:
            db.commit()
        except IntegrityError:
            # Extremely unlikely reference collision under concurrency - retry with a new one.
            db.rollback()
            file_service.remove_request_files(reference, settings)
            logger.warning("Reference collision on attempt %s, retrying", attempt + 1)
            continue
        except Exception:
            db.rollback()
            file_service.remove_request_files(reference, settings)
            raise
        db.refresh(req)
        logger.info(
            "Request %s saved (weightage=%s, files=%s)", reference, req.weightage, len(stored)
        )
        break
    else:
        raise AppError("We could not save your request. Please try again.", status_code=500, code="save_failed")

    if not settings.email_configured:
        logger.warning("Email not configured - %s saved without notifications", req.reference_number)
    return req


def notify_in_background(
    session_factory: sessionmaker[Session], request_id: int, settings: Settings, email_service: EmailService
) -> None:
    """Send the emails for a saved request. Runs as a FastAPI background task, after the response.

    It opens its own database session because the request's session is already closed by then.
    Any failure is logged and recorded on the row (so `app.cli retry-emails` can resend); it never
    affects the student, whose request is already saved.
    """
    with session_factory() as db:
        req = db.get(AssignmentRequest, request_id)
        if req is None:
            logger.error("Background email: request id %s not found", request_id)
            return
        try:
            notify(db, req, email_service, settings)
        except Exception:  # defensive: unexpected template/runtime errors
            db.rollback()
            logger.exception("Unexpected error while emailing for %s", req.reference_number)
            req = db.get(AssignmentRequest, request_id)
            if req is not None:
                req.email_status = _compute_email_status(req, settings)
                req.last_email_error = "Unexpected error while sending notifications"
                db.commit()


def retry_failed_notifications(
    db: Session, *, settings: Settings, email_service: EmailService, limit: int = 50
) -> tuple[list[AssignmentRequest], int]:
    """Retry notifications for requests that are not fully notified. Returns (processed, fully_sent)."""
    pending = list(
        db.scalars(
            select(AssignmentRequest)
            .where(AssignmentRequest.email_status.in_(EmailStatus.RETRYABLE))
            .order_by(AssignmentRequest.created_at)
            .limit(limit)
        )
    )
    fully_sent = 0
    for req in pending:
        notify(db, req, email_service, settings)
        if req.email_status == EmailStatus.SENT:
            fully_sent += 1
    return pending, fully_sent


def resend_due_notifications(
    db: Session, *, settings: Settings, email_service: EmailService, now: datetime | None = None, limit: int = 50
) -> list[AssignmentRequest]:
    """Automatically retry emails that never went out. Called on a timer by the running backend.

    Skips requests younger than EMAIL_RETRY_MIN_AGE_SECONDS (their first send may still be running)
    and requests that already used up EMAIL_MAX_ATTEMPTS.
    """
    if not settings.email_configured:
        return []
    now = now or datetime.now(timezone.utc)
    cutoff = now - timedelta(seconds=settings.email_retry_min_age_seconds)
    due = list(
        db.scalars(
            select(AssignmentRequest)
            .where(
                AssignmentRequest.email_status.in_(EmailStatus.RETRYABLE),
                AssignmentRequest.email_attempts < settings.email_max_attempts,
                AssignmentRequest.created_at <= cutoff,
            )
            .order_by(AssignmentRequest.created_at)
            .limit(limit)
        )
    )
    for req in due:
        try:
            notify(db, req, email_service, settings)
        except Exception:  # defensive: never let one bad row stop the others
            db.rollback()
            logger.exception("Automatic email retry crashed for %s", req.reference_number)
            req.email_attempts = (req.email_attempts or 0) + 1  # count it, so it can't retry forever
            req.email_status = _compute_email_status(req, settings)
            req.last_email_error = "Unexpected error while sending notifications"
            db.commit()
            continue
        logger.info("Automatic email retry for %s: %s", req.reference_number, req.email_status)
    return due


def submission_message(req: AssignmentRequest) -> str:
    status = req.email_status
    if status == EmailStatus.PENDING:
        # Emails are sent just after this response, so we cannot promise delivery yet.
        return (
            "Your request has been received and saved. A confirmation email should arrive shortly - "
            "please keep your reference number safe."
        )
    if status == EmailStatus.SENT:
        return "Your request has been received. A confirmation email is on its way to your inbox."
    if status == EmailStatus.PARTIAL and req.student_email_sent_at is not None:
        return "Your request has been received and a confirmation email has been sent to you."
    if status == EmailStatus.PARTIAL:
        return (
            "Your request has been received and our team has been notified. We could not send your "
            "confirmation email right now - please keep your reference number safe."
        )
    return (
        "Your request has been received and saved safely, but our email notifications are experiencing "
        "a problem, so you may not receive a confirmation email. Please keep your reference number - "
        "our team will still review your request."
    )


def public_stats(db: Session) -> tuple[int, int]:
    """(students helped, requests received), counted live from the saved requests.

    A student is counted once however many requests they send (same email address, any case).
    Discarded spam (honeypot) is never saved, so it is never counted.
    """
    students = db.scalar(select(func.count(func.distinct(func.lower(AssignmentRequest.email))))) or 0
    requests = db.scalar(select(func.count(AssignmentRequest.id))) or 0
    return students, requests
