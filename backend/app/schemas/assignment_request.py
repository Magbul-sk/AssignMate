"""Pydantic schemas for assignment requests."""

from __future__ import annotations

import re
from datetime import date, datetime, time, timedelta, timezone
from enum import Enum

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.security import clean_multiline, clean_single_line
from app.utils.pricing import MAX_WEIGHTAGE, MIN_WEIGHTAGE


class ProjectType(str, Enum):
    INDIVIDUAL = "individual"
    GROUP = "group"


class SupportType(str, Enum):
    ASSIGNMENT_GUIDANCE = "assignment_guidance"
    RESEARCH_SUPPORT = "research_support"
    PROOFREADING = "proofreading"
    REFERENCING_SUPPORT = "referencing_support"
    TUTORING = "tutoring"
    OTHER = "other"


PROJECT_TYPE_LABELS = {
    ProjectType.INDIVIDUAL.value: "Individual Project",
    ProjectType.GROUP.value: "Group Project",
}

SUPPORT_TYPE_LABELS = {
    SupportType.ASSIGNMENT_GUIDANCE.value: "Assignment Guidance",
    SupportType.RESEARCH_SUPPORT.value: "Research Support",
    SupportType.PROOFREADING.value: "Proofreading",
    SupportType.REFERENCING_SUPPORT.value: "Referencing Support",
    SupportType.TUTORING.value: "Tutoring",
    SupportType.OTHER.value: "Other",
}

_COUNTRY_CODE = re.compile(r"^\+[1-9]\d{0,3}$")
_PHONE_SEPARATORS = re.compile(r"[\s\-().]")
_HAS_LETTER = re.compile(r"[^\W\d_]", re.UNICODE)

MAX_DEADLINE_AHEAD_DAYS = 730


class AssignmentRequestCreate(BaseModel):
    """Validated payload for a new request. Price is intentionally NOT accepted from clients."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr = Field(max_length=254)
    country_code: str = Field(min_length=2, max_length=5)
    whatsapp_number: str = Field(min_length=6, max_length=20)

    subject: str = Field(min_length=2, max_length=150)
    assignment_title: str | None = Field(default=None, max_length=200)
    weightage: int = Field(ge=MIN_WEIGHTAGE, le=MAX_WEIGHTAGE)
    submission_date: date
    submission_time: time
    project_type: ProjectType

    support_types: list[SupportType] = Field(min_length=1, max_length=len(SupportType))
    assignment_description: str = Field(min_length=20, max_length=5000)
    additional_notes: str | None = Field(default=None, max_length=2000)

    accepted_terms: bool

    # ------------------------------------------------------------------ cleaning
    @field_validator("full_name", "subject", "assignment_title", mode="before")
    @classmethod
    def _single_line(cls, value: object) -> object:
        if isinstance(value, str):
            value = clean_single_line(value)
            return value or None
        return value

    @field_validator("assignment_description", "additional_notes", mode="before")
    @classmethod
    def _multi_line(cls, value: object) -> object:
        if isinstance(value, str):
            value = clean_multiline(value)
            return value or None
        return value

    @field_validator("email", mode="before")
    @classmethod
    def _normalise_email(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value

    # ------------------------------------------------------------------ rules
    @field_validator("full_name")
    @classmethod
    def _name_has_letters(cls, value: str) -> str:
        if not _HAS_LETTER.search(value):
            raise ValueError("Please enter your name using letters.")
        return value

    @field_validator("country_code", mode="before")
    @classmethod
    def _country_code(cls, value: object) -> object:
        if isinstance(value, str):
            value = value.strip().replace(" ", "")
            if value and not value.startswith("+"):
                value = f"+{value}"
            if not _COUNTRY_CODE.match(value):
                raise ValueError("Please choose a valid country code, e.g. +44.")
        return value

    @field_validator("whatsapp_number", mode="before")
    @classmethod
    def _whatsapp(cls, value: object) -> object:
        if isinstance(value, str):
            digits = _PHONE_SEPARATORS.sub("", value)
            if digits.startswith("+"):
                raise ValueError("Enter the number without the country code.")
            if not digits.isdigit() or not 6 <= len(digits) <= 15:
                raise ValueError("Please enter a valid WhatsApp number (6-15 digits).")
            return digits
        return value

    @field_validator("submission_date")
    @classmethod
    def _deadline(cls, value: date) -> date:
        # Allow "yesterday" in UTC so students in timezones ahead of UTC are not rejected.
        today = datetime.now(timezone.utc).date()
        if value < today - timedelta(days=1):
            raise ValueError("The submission date cannot be in the past.")
        if value > today + timedelta(days=MAX_DEADLINE_AHEAD_DAYS):
            raise ValueError("The submission date is too far in the future.")
        return value

    @field_validator("support_types")
    @classmethod
    def _dedupe_support(cls, value: list[SupportType]) -> list[SupportType]:
        return list(dict.fromkeys(value))

    @field_validator("accepted_terms")
    @classmethod
    def _must_accept(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Please confirm the declaration before submitting.")
        return value


# ---------------------------------------------------------------------- responses


class UploadedFileOut(BaseModel):
    name: str
    size_bytes: int


class SubmissionResponse(BaseModel):
    reference_number: str
    created_at: datetime
    weightage: int
    estimated_price: int
    currency_code: str | None
    currency_symbol: str | None
    uploaded_files: list[UploadedFileOut]
    email_status: str
    admin_notified: bool
    confirmation_email_sent: bool
    message: str


class RequestStatusResponse(BaseModel):
    """Public status lookup - deliberately excludes personal details."""

    reference_number: str
    status: str
    created_at: datetime
    estimated_price: int
    currency_code: str | None
    documents_received: int


class PublicConfigResponse(BaseModel):
    app_name: str
    currency_code: str | None
    currency_symbol: str | None
    currency_confirmed: bool
    min_weightage: int
    max_weightage: int
    max_upload_size_mb: int
    max_upload_files: int
    # All files of one request together, in MB.
    max_total_upload_mb: float
    allowed_file_types: list[str]
    whatsapp_number: str | None
    contact_email: str | None
    support_types: dict[str, str]
    project_types: dict[str, str]


class RetryResult(BaseModel):
    processed: int
    fully_sent: int
    still_failing: int
    references: list[str]


class StatsResponse(BaseModel):
    """Public counters shown on the website. Worked out from the saved requests on every call."""

    students_helped: int = Field(description="Distinct students (by email address) who have submitted a request")
    requests_received: int = Field(description="Every saved request")
