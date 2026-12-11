"""Shared pytest fixtures: isolated app instance, temp SQLite DB, fake email sender."""

from __future__ import annotations

import io
import zipfile
from datetime import date, timedelta
from email.message import EmailMessage
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.database.database import run_migrations
from app.main import create_app as _create_app
from app.services.email_service import EmailDeliveryError


class FakeSender:
    """Captures outgoing emails; can be told to fail for specific recipients."""

    def __init__(self) -> None:
        self.sent: list[EmailMessage] = []
        self.fail_for: set[str] = set()
        self.fail_all = False

    def send(self, message: EmailMessage) -> None:
        if self.fail_all or message["To"] in self.fail_for:
            raise EmailDeliveryError("SMTP delivery failed: simulated")
        self.sent.append(message)

    def subjects(self) -> list[str]:
        return [m["Subject"] for m in self.sent]


def create_app(settings: Settings, **kwargs):
    """The app no longer migrates on start-up, so tests create the schema first (like `alembic upgrade head`)."""
    run_migrations(settings.resolved_database_url)
    return _create_app(settings, **kwargs)


def make_settings(tmp_path: Path, **overrides) -> Settings:
    values = dict(
        app_env="test",
        database_url=f"sqlite:///{(tmp_path / 'test.db').as_posix()}",
        upload_dir=str(tmp_path / "uploads"),
        frontend_origin="http://localhost:5173",
        smtp_user="sender@example.com",
        smtp_password="app-password",
        admin_email="admin@example.com",
        contact_email="hello@example.com",
        currency_code="GBP",
        currency_symbol="£",
        max_upload_size_mb=1,
        max_upload_files=3,
        rate_limit_requests=100,
        rate_limit_window_seconds=60,
        min_form_fill_seconds=5,
        email_retry_interval_seconds=0,  # tests that need the automatic retry turn it on themselves
        log_level="WARNING",
    )
    values.update(overrides)
    return Settings(_env_file=None, **values)


@pytest.fixture
def sender() -> FakeSender:
    return FakeSender()


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return make_settings(tmp_path)


@pytest.fixture
def client(settings: Settings, sender: FakeSender):
    app = create_app(settings, email_sender=sender)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def make_client(tmp_path: Path, sender: FakeSender):
    """Factory for clients with custom settings."""
    clients: list[TestClient] = []

    def _make(**overrides) -> TestClient:
        app = create_app(make_settings(tmp_path, **overrides), email_sender=sender)
        c = TestClient(app)
        c.__enter__()
        clients.append(c)
        return c

    yield _make
    for c in clients:
        c.__exit__(None, None, None)


def valid_form(**overrides) -> dict:
    data = {
        "full_name": "Ada Lovelace",
        "email": "Ada@Example.com",
        "country_code": "+44",
        "whatsapp_number": "7700 900123",
        "subject": "Computer Science 101",
        "assignment_title": "Analytical Engines",
        "weightage": "40",
        "submission_date": (date.today() + timedelta(days=14)).isoformat(),
        "submission_time": "17:00",
        "project_type": "individual",
        "support_types": ["assignment_guidance", "proofreading"],
        "assignment_description": "I need guidance on structuring my report about analytical engines.",
        "additional_notes": "Prefer WhatsApp contact.",
        "accepted_terms": "true",
        "form_elapsed_seconds": "42",
        "company_website": "",
    }
    data.update(overrides)
    return {k: v for k, v in data.items() if v is not None}


def pdf_bytes() -> bytes:
    return b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"


def docx_bytes() -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("[Content_Types].xml", "<Types/>")
        archive.writestr("word/document.xml", "<w:document/>")
    return buffer.getvalue()


def doc_bytes() -> bytes:
    return bytes.fromhex("D0CF11E0A1B11AE1") + b"\x00" * 512
