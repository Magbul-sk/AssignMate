"""Tests for the setup-email helpers (no network access)."""

import smtplib

import pytest

from app.cli import normalise_app_password, update_env_value
from app.services.email_service import EmailDeliveryError, SmtpEmailSender
from tests.conftest import make_settings


def test_update_env_value_replaces_existing_line_only():
    text = "SMTP_USER=a@b.com\n# SMTP_PASSWORD=old comment\nSMTP_PASSWORD=\nADMIN_EMAIL=x@y.com\n"
    result = update_env_value(text, "SMTP_PASSWORD", "abcdefghijklmnop")
    assert "SMTP_PASSWORD=abcdefghijklmnop\n" in result
    assert "# SMTP_PASSWORD=old comment" in result  # comments untouched
    assert result.count("SMTP_PASSWORD=abcdefghijklmnop") == 1
    assert "ADMIN_EMAIL=x@y.com" in result


def test_update_env_value_appends_when_missing():
    assert update_env_value("A=1", "SMTP_PASSWORD", "p" * 16) == "A=1\nSMTP_PASSWORD=" + "p" * 16 + "\n"


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("abcd efgh ijkl mnop", "abcdefghijklmnop"),
        ("  abcdefghijklmnop \n", "abcdefghijklmnop"),
        ("too short", None),
        ("abcd-efgh-ijkl-mnop", None),
        ("", None),
    ],
)
def test_normalise_app_password(raw, expected):
    assert normalise_app_password(raw) == expected


def test_check_login_reports_bad_credentials(monkeypatch, tmp_path):
    class FakeSMTP:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def ehlo(self):
            pass

        def starttls(self, **kwargs):
            pass

        def login(self, user, password):
            raise smtplib.SMTPAuthenticationError(535, b"Username and Password not accepted")

    monkeypatch.setattr(smtplib, "SMTP", FakeSMTP)
    sender = SmtpEmailSender(make_settings(tmp_path, smtp_password="wrongwrongwrongw"))
    with pytest.raises(EmailDeliveryError, match="authentication failed"):
        sender.check_login()
