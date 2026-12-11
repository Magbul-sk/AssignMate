"""AssignmentRequest ORM model."""

from __future__ import annotations

from datetime import date, datetime, time, timezone

from sqlalchemy import JSON, Date, DateTime, Integer, String, Text, Time
from sqlalchemy.orm import Mapped, mapped_column

from app.database.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class EmailStatus:
    PENDING = "pending"
    SENT = "sent"
    PARTIAL = "partial"
    FAILED = "failed"
    NOT_CONFIGURED = "not_configured"

    RETRYABLE = (PENDING, PARTIAL, FAILED, NOT_CONFIGURED)


class AssignmentRequest(Base):
    __tablename__ = "assignment_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    reference_number: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)

    # Personal details
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(254), nullable=False, index=True)
    country_code: Mapped[str] = mapped_column(String(6), nullable=False)
    whatsapp_number: Mapped[str] = mapped_column(String(20), nullable=False)

    # Assignment details
    subject: Mapped[str] = mapped_column(String(150), nullable=False)
    assignment_title: Mapped[str | None] = mapped_column(String(200), nullable=True)
    weightage: Mapped[int] = mapped_column(Integer, nullable=False)
    submission_date: Mapped[date] = mapped_column(Date, nullable=False)
    submission_time: Mapped[time | None] = mapped_column(Time, nullable=True)
    project_type: Mapped[str] = mapped_column(String(20), nullable=False)

    # Support requirements
    support_types: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    assignment_description: Mapped[str] = mapped_column(Text, nullable=False)
    additional_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Pricing (always calculated server-side)
    additional_amount: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_price: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str | None] = mapped_column(String(8), nullable=True)

    # Documents: list of {original_name, stored_name, size_bytes, content_type}
    uploaded_files: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)

    # Workflow / notification tracking
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="received")
    email_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=EmailStatus.PENDING, index=True
    )
    admin_email_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    student_email_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    email_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_email_error: Mapped[str | None] = mapped_column(String(500), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    @property
    def whatsapp_full(self) -> str:
        return f"{self.country_code} {self.whatsapp_number}"

    def __repr__(self) -> str:  # pragma: no cover - debugging aid
        return f"<AssignmentRequest {self.reference_number} email_status={self.email_status}>"
