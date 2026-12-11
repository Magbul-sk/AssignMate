"""Gmail SMTP email delivery with HTML templates."""

from __future__ import annotations

import logging
import smtplib
import ssl
from dataclasses import dataclass, field
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import formataddr, make_msgid
from pathlib import Path
from typing import Protocol

from jinja2 import Environment, FileSystemLoader, select_autoescape

from app.core.config import Settings
from app.core.security import mask_email
from app.models.assignment_request import AssignmentRequest
from app.schemas.assignment_request import PROJECT_TYPE_LABELS, SUPPORT_TYPE_LABELS
from app.utils.pricing import format_price

logger = logging.getLogger("assignmate.email")

TEMPLATE_DIR = Path(__file__).resolve().parents[1] / "templates" / "emails"


class EmailDeliveryError(Exception):
    """Raised when a message could not be delivered to the SMTP server."""


class EmailSender(Protocol):
    def send(self, message: EmailMessage) -> None: ...


class SmtpEmailSender:
    """Sends messages through an SMTP server (Gmail: smtp.gmail.com:587 with STARTTLS)."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def send(self, message: EmailMessage) -> None:
        self._session(lambda smtp: smtp.send_message(message))

    def check_login(self) -> None:
        """Connect and authenticate without sending anything (used to verify credentials)."""
        self._session(lambda smtp: None)

    def _session(self, action) -> None:
        s = self.settings
        context = ssl.create_default_context()
        try:
            if s.smtp_port == 465:
                with smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, timeout=s.smtp_timeout_seconds, context=context) as smtp:
                    smtp.login(s.smtp_user, s.smtp_password)
                    action(smtp)
            else:
                with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=s.smtp_timeout_seconds) as smtp:
                    smtp.ehlo()
                    smtp.starttls(context=context)
                    smtp.ehlo()
                    smtp.login(s.smtp_user, s.smtp_password)
                    action(smtp)
        except smtplib.SMTPAuthenticationError as exc:
            raise EmailDeliveryError(
                "SMTP authentication failed - check SMTP_USER and the Gmail App Password"
            ) from exc
        except smtplib.SMTPRecipientsRefused as exc:
            raise EmailDeliveryError("Recipient address was refused by the SMTP server") from exc
        except (smtplib.SMTPException, OSError) as exc:
            raise EmailDeliveryError(f"SMTP delivery failed: {type(exc).__name__}") from exc


@dataclass
class NotificationResult:
    admin_sent: bool = False
    student_sent: bool = False
    errors: list[str] = field(default_factory=list)


class EmailService:
    def __init__(self, settings: Settings, sender: EmailSender | None = None) -> None:
        self.settings = settings
        self.sender: EmailSender = sender or SmtpEmailSender(settings)
        self.templates = Environment(
            loader=FileSystemLoader(str(TEMPLATE_DIR)),
            autoescape=select_autoescape(["html", "xml"]),
            trim_blocks=True,
            lstrip_blocks=True,
        )

    @property
    def configured(self) -> bool:
        return self.settings.email_configured

    # ------------------------------------------------------------------ building
    def _context(self, req: AssignmentRequest) -> dict:
        s = self.settings
        fmt = lambda amount: format_price(amount, s.currency_symbol, s.currency_code)  # noqa: E731
        whatsapp_digits = f"{req.country_code}{req.whatsapp_number}".lstrip("+")
        return {
            "app_name": s.app_name,
            "req": req,
            "reference": req.reference_number,
            "submitted_at": (req.created_at or datetime.now(timezone.utc)).strftime("%d %B %Y, %H:%M UTC"),
            "deadline_date": req.submission_date.strftime("%A, %d %B %Y"),
            "deadline_time": req.submission_time.strftime("%H:%M") if req.submission_time else None,
            "project_type_label": PROJECT_TYPE_LABELS.get(req.project_type, req.project_type),
            "support_labels": [SUPPORT_TYPE_LABELS.get(t, t) for t in req.support_types],
            "weightage_display": f"{req.weightage}%",
            "additional_display": fmt(req.additional_amount),
            "estimated_display": fmt(req.estimated_price),
            "currency_label": s.currency_code or "To be confirmed",
            "whatsapp_link": f"https://wa.me/{whatsapp_digits}",
            "contact_email": s.contact_email or s.admin_email,
            "contact_whatsapp": s.whatsapp_number,
            "year": datetime.now(timezone.utc).year,
        }

    def _message(self, *, to: str, subject: str, html: str, text: str, reply_to: str | None) -> EmailMessage:
        message = EmailMessage()
        message["Subject"] = subject
        message["From"] = formataddr((self.settings.email_from_name, self.settings.smtp_user))
        message["To"] = to
        if reply_to:
            message["Reply-To"] = reply_to
        domain = self.settings.smtp_user.partition("@")[2] or "assignmate.local"
        message["Message-ID"] = make_msgid(domain=domain)
        message.set_content(text)
        message.add_alternative(html, subtype="html")
        return message

    def build_admin_notification(self, req: AssignmentRequest) -> EmailMessage:
        ctx = self._context(req)
        html = self.templates.get_template("admin_notification.html").render(**ctx)
        text = self.templates.get_template("admin_notification.txt").render(**ctx)
        return self._message(
            to=self.settings.admin_email,
            subject=f"New form submission from {req.full_name}",
            html=html,
            text=text,
            reply_to=req.email,
        )

    def build_student_confirmation(self, req: AssignmentRequest) -> EmailMessage:
        ctx = self._context(req)
        html = self.templates.get_template("student_confirmation.html").render(**ctx)
        text = self.templates.get_template("student_confirmation.txt").render(**ctx)
        return self._message(
            to=req.email,
            subject=f"Your AssignMate Request Has Been Received – {req.reference_number}",
            html=html,
            text=text,
            reply_to=self.settings.contact_email or self.settings.admin_email or None,
        )

    # ------------------------------------------------------------------ sending
    def send_notifications(
        self, req: AssignmentRequest, *, send_admin: bool = True, send_student: bool = True
    ) -> NotificationResult:
        """Attempt both notifications independently; one failing never blocks the other."""
        result = NotificationResult()
        if not self.configured:
            result.errors.append("Email is not configured (SMTP_USER / SMTP_PASSWORD / AUTHOR_EMAIL)")
            logger.warning("Email not configured - notifications skipped for %s", req.reference_number)
            return result

        if send_admin:
            try:
                self.sender.send(self.build_admin_notification(req))
                result.admin_sent = True
                logger.info("Admin notification sent for %s", req.reference_number)
            except EmailDeliveryError as exc:
                result.errors.append(f"admin: {exc}")
                logger.error("Admin notification failed for %s: %s", req.reference_number, exc)

        if send_student:
            try:
                self.sender.send(self.build_student_confirmation(req))
                result.student_sent = True
                logger.info(
                    "Student confirmation sent for %s to %s", req.reference_number, mask_email(req.email)
                )
            except EmailDeliveryError as exc:
                result.errors.append(f"student: {exc}")
                logger.error("Student confirmation failed for %s: %s", req.reference_number, exc)

        return result
