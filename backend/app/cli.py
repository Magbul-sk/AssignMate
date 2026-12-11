"""Administrator command-line tools.

Usage (from the backend/ folder):
    poetry run python -m app.cli list [--failed] [--limit 20]
    poetry run python -m app.cli show AM-20261205-ABC234
    poetry run python -m app.cli retry-emails [--limit 50]
    poetry run python -m app.cli test-email
    poetry run python -m app.cli setup-email      # securely save + verify the Gmail App Password

These run on your own computer, never on Vercel. They use DATABASE_URL from backend/.env, so to work on the live
database set it for one command first (PowerShell):
    $env:DATABASE_URL="<your Neon connection string>"; poetry run python -m app.cli list
The database schema must exist first:  poetry run alembic upgrade head
"""

from __future__ import annotations

import argparse
import getpass
import re
import sys

from sqlalchemy import select

from app.core.config import BACKEND_DIR, get_settings
from app.core.logging import configure_logging
from app.database.database import build_engine, build_session_factory
from app.models.assignment_request import AssignmentRequest, EmailStatus
from app.services import request_service
from app.services.email_service import EmailDeliveryError, EmailService, SmtpEmailSender


def _session():
    settings = get_settings()
    url = settings.resolved_database_url
    engine = build_engine(url)
    return settings, build_session_factory(engine)()


def cmd_list(args: argparse.Namespace) -> int:
    _, db = _session()
    query = select(AssignmentRequest).order_by(AssignmentRequest.created_at.desc()).limit(args.limit)
    if args.failed:
        query = query.where(AssignmentRequest.email_status.in_(EmailStatus.RETRYABLE))
    rows = list(db.scalars(query))
    if not rows:
        print("No requests found.")
        return 0
    print(f"{'REFERENCE':<20} {'CREATED (UTC)':<17} {'EMAIL':<15} {'PRICE':>5}  SUBJECT")
    for r in rows:
        print(
            f"{r.reference_number:<20} {r.created_at:%Y-%m-%d %H:%M} {r.email_status:<15} "
            f"{r.estimated_price:>5}  {r.subject[:40]}"
        )
    return 0


def cmd_show(args: argparse.Namespace) -> int:
    _, db = _session()
    r = request_service.get_by_reference(db, args.reference.strip().upper())
    if r is None:
        print("Request not found.", file=sys.stderr)
        return 1
    fields = [
        "reference_number", "created_at", "full_name", "email", "country_code", "whatsapp_number",
        "subject", "assignment_title", "weightage", "submission_date", "submission_time", "project_type",
        "support_types", "estimated_price", "currency", "email_status", "email_attempts", "last_email_error",
    ]
    for f in fields:
        print(f"{f:<24} {getattr(r, f)}")
    print(f"{'assignment_description':<24} {r.assignment_description}")
    if r.additional_notes:
        print(f"{'additional_notes':<24} {r.additional_notes}")
    for f in r.uploaded_files:
        if f.get("storage") == "blob":
            where = f"Vercel Blob: {f['blob_pathname']}"
        else:
            where = f"uploads/{r.reference_number}/{f['stored_name']}"
        print(f"{'file':<24} {f['original_name']} -> {where}")
    return 0


def cmd_retry(args: argparse.Namespace) -> int:
    settings, db = _session()
    if not settings.email_configured:
        print("Email is not configured. Set SMTP_USER, SMTP_PASSWORD and AUTHOR_EMAIL in backend/.env.")
        return 1
    processed, fully_sent = request_service.retry_failed_notifications(
        db, settings=settings, email_service=EmailService(settings), limit=args.limit
    )
    print(f"Processed {len(processed)} request(s); {fully_sent} now fully notified.")
    for r in processed:
        print(f"  {r.reference_number}: {r.email_status}" + (f" ({r.last_email_error})" if r.last_email_error else ""))
    return 0 if fully_sent == len(processed) else 2


def cmd_test_email(_: argparse.Namespace) -> int:
    from email.message import EmailMessage

    settings = get_settings()
    if not settings.email_configured:
        print("Email is not configured. Set SMTP_USER, SMTP_PASSWORD and AUTHOR_EMAIL in backend/.env.")
        return 1
    service = EmailService(settings)
    msg = EmailMessage()
    msg["Subject"] = "AssignMate SMTP test"
    msg["From"] = settings.smtp_user
    msg["To"] = settings.admin_email
    msg.set_content("If you can read this, AssignMate can send email through Gmail SMTP.")
    try:
        service.sender.send(msg)
    except EmailDeliveryError as exc:
        print(f"FAILED: {exc}")
        return 1
    print(f"Test email sent to {settings.admin_email}.")
    return 0


def update_env_value(text: str, key: str, value: str) -> str:
    """Set KEY=value in .env text, replacing an existing (uncommented) line or appending one."""
    pattern = re.compile(rf"^{re.escape(key)}=.*$", re.MULTILINE)
    line = f"{key}={value}"
    if pattern.search(text):
        return pattern.sub(lambda _: line, text, count=1)
    separator = "" if not text or text.endswith("\n") else "\n"
    return f"{text}{separator}{line}\n"


def normalise_app_password(raw: str) -> str | None:
    """Gmail shows App Passwords as 'abcd efgh ijkl mnop'. Returns the 16 characters, or None if invalid."""
    password = re.sub(r"\s+", "", raw)
    return password if re.fullmatch(r"[A-Za-z0-9]{16}", password) else None


def cmd_setup_email(_: argparse.Namespace) -> int:
    env_path = BACKEND_DIR / ".env"
    if not env_path.exists():
        print("backend/.env not found. Create it first: Copy-Item .env.example .env")
        return 1
    settings = get_settings()
    if not settings.smtp_user or not settings.admin_email:
        print("Set SMTP_USER and AUTHOR_EMAIL in backend/.env first.")
        return 1

    print(f"Sending account : {settings.smtp_user}")
    print(f"Alerts go to    : {settings.admin_email}")
    print("Paste the 16-character Gmail App Password (input is hidden; spaces are fine).")
    print("Create one at https://myaccount.google.com/apppasswords (needs 2-Step Verification).")
    password = normalise_app_password(getpass.getpass("App Password: "))
    if password is None:
        print("That doesn't look like a Gmail App Password (16 letters). Nothing was saved.")
        return 1

    candidate = settings.model_copy(update={"smtp_password": password})
    print("Checking the password with Gmail...")
    try:
        SmtpEmailSender(candidate).check_login()
    except EmailDeliveryError as exc:
        print(f"FAILED: {exc}. Nothing was saved.")
        print("Make sure the App Password was created for the same account as SMTP_USER.")
        return 1

    env_path.write_text(update_env_value(env_path.read_text(encoding="utf-8"), "SMTP_PASSWORD", password), encoding="utf-8")
    print("Password verified and saved to backend/.env.")
    get_settings.cache_clear()

    if cmd_test_email(argparse.Namespace()) != 0:
        return 1

    _, db = _session()
    pending = list(db.scalars(select(AssignmentRequest).where(AssignmentRequest.email_status.in_(EmailStatus.RETRYABLE))))
    if pending:
        answer = input(f"Send the emails for {len(pending)} saved request(s) that were never emailed? [y/N] ")
        if answer.strip().lower() in {"y", "yes"}:
            cmd_retry(argparse.Namespace(limit=len(pending)))

    print("\nDone. Now RESTART the backend so the website uses the new settings.")
    return 0


def main(argv: list[str] | None = None) -> int:
    configure_logging("WARNING")
    parser = argparse.ArgumentParser(prog="app.cli", description="AssignMate admin tools")
    sub = parser.add_subparsers(dest="command", required=True)

    p_list = sub.add_parser("list", help="List recent requests")
    p_list.add_argument("--failed", action="store_true", help="Only requests with undelivered emails")
    p_list.add_argument("--limit", type=int, default=20)
    p_list.set_defaults(func=cmd_list)

    p_show = sub.add_parser("show", help="Show a request in full")
    p_show.add_argument("reference")
    p_show.set_defaults(func=cmd_show)

    p_retry = sub.add_parser("retry-emails", help="Retry undelivered notifications")
    p_retry.add_argument("--limit", type=int, default=50)
    p_retry.set_defaults(func=cmd_retry)

    p_test = sub.add_parser("test-email", help="Send a test email to AUTHOR_EMAIL")
    p_test.set_defaults(func=cmd_test_email)

    p_setup = sub.add_parser("setup-email", help="Securely save and verify the Gmail App Password")
    p_setup.set_defaults(func=cmd_setup_email)

    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
