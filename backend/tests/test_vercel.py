"""Behaviour needed for the Vercel deployment: Postgres URLs, start-up checks, total upload limit, shared rate
limiter, cron endpoint, inline emails, Vercel Blob storage and the visitor's IP address."""

from types import SimpleNamespace

import pytest
from sqlalchemy import select

from app.core.config import Settings
from app.core.security import client_ip
from app.models.assignment_request import AssignmentRequest
from app.models.rate_limit import RateLimitHit
from app.services import file_service

from .conftest import create_app, make_settings, pdf_bytes, valid_form


def submit(client, files=None, **overrides):
    return client.post("/api/requests", data=valid_form(**overrides), files=files or [])


# ----------------------------------------------------------------------------- database URL


@pytest.mark.parametrize(
    ("given", "expected"),
    [
        (
            "postgres://u:p@ep-x-pooler.neon.tech/db",
            "postgresql+psycopg://u:p@ep-x-pooler.neon.tech/db?sslmode=require",
        ),
        (
            "postgresql://u:p@ep-x.neon.tech/db?sslmode=require&channel_binding=require",
            "postgresql+psycopg://u:p@ep-x.neon.tech/db?sslmode=require&channel_binding=require",
        ),
        ("postgresql://u:p@localhost:5432/db", "postgresql+psycopg://u:p@localhost:5432/db"),
    ],
)
def test_postgres_urls_use_psycopg_and_ssl(given, expected):
    assert Settings(_env_file=None, database_url=given).resolved_database_url == expected


# ----------------------------------------------------------------------------- start-up checks


def test_refuses_to_start_on_vercel_with_sqlite_or_local_files(tmp_path):
    settings = make_settings(tmp_path, vercel=True)
    with pytest.raises(RuntimeError) as exc:
        create_app(settings)
    assert "DATABASE_URL" in str(exc.value) and "STORAGE_BACKEND" in str(exc.value)


def test_no_problems_off_vercel(tmp_path):
    assert make_settings(tmp_path).deployment_problems() == []


# ----------------------------------------------------------------------------- total upload limit


def test_total_upload_limit_is_enforced_and_published(make_client):
    client = make_client(max_upload_size_mb=1, max_upload_files=3, max_total_upload_mb=0.001)  # about 1 KB
    assert client.get("/api/config").json()["max_total_upload_mb"] == 0.0
    files = [
        ("files", ("a.pdf", pdf_bytes() + b" " * 600, "application/pdf")),
        ("files", ("b.pdf", pdf_bytes() + b" " * 600, "application/pdf")),
    ]
    response = submit(client, files=files)
    assert response.status_code == 413
    assert "add up to more than" in response.json()["detail"]


def test_total_upload_limit_defaults_to_all_files_full(tmp_path):
    settings = make_settings(tmp_path, max_upload_size_mb=2, max_upload_files=3)
    assert settings.max_total_upload_bytes == 6 * 1024 * 1024
    capped = make_settings(tmp_path, max_upload_size_mb=10, max_upload_files=5, max_total_upload_mb=4)
    assert capped.max_total_upload_bytes == 4 * 1024 * 1024
    assert capped.max_request_body_bytes < 4.5 * 1000 * 1000  # stays under Vercel's 4.5 MB request limit


# ----------------------------------------------------------------------------- shared rate limiter


def test_database_rate_limiter_blocks_and_stores_only_a_hash(make_client):
    client = make_client(rate_limit_backend="database", rate_limit_requests=2)
    assert submit(client).status_code == 201
    assert submit(client).status_code == 201
    blocked = submit(client)
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) > 0
    with client.app.state.session_factory() as db:
        keys = list(db.scalars(select(RateLimitHit.key)))
    assert len(keys) == 2 and all(len(k) == 64 and "testclient" not in k for k in keys)


def test_database_rate_limiter_is_shared_between_instances(tmp_path):
    settings = make_settings(tmp_path, rate_limit_backend="database", rate_limit_requests=1)
    first, second = create_app(settings), create_app(settings)  # two "server instances", one database
    assert first.state.submission_rate_limiter.hit("1.2.3.4") == (True, 0)
    allowed, _ = second.state.submission_rate_limiter.hit("1.2.3.4")
    assert allowed is False


# ----------------------------------------------------------------------------- cron endpoint


def test_cron_endpoint_is_hidden_without_a_secret(client):
    assert client.get("/api/cron/resend-emails").status_code == 404


def test_cron_endpoint_needs_the_right_secret_and_resends(make_client, sender):
    client = make_client(cron_secret="s3cret-value-123456", email_retry_min_age_seconds=0)
    sender.fail_all = True
    ref = submit(client).json()["reference_number"]
    sender.fail_all = False

    assert client.get("/api/cron/resend-emails").status_code == 401
    wrong = {"Authorization": "Bearer nope"}
    assert client.get("/api/cron/resend-emails", headers=wrong).status_code == 401

    right = {"Authorization": "Bearer s3cret-value-123456"}
    response = client.get("/api/cron/resend-emails", headers=right)
    assert response.status_code == 200
    assert response.json() == {"processed": 1, "references": [ref]}
    assert len(sender.sent) == 2


# ----------------------------------------------------------------------------- inline emails


def test_inline_mode_sends_before_replying(make_client, sender):
    client = make_client(email_send_mode="inline")
    body = submit(client).json()
    assert body["email_status"] == "sent"
    assert body["admin_notified"] is True and body["confirmation_email_sent"] is True
    assert len(sender.sent) == 2


def test_inline_mode_failure_still_saves_and_succeeds(make_client, sender):
    client = make_client(email_send_mode="inline")
    sender.fail_all = True
    response = submit(client)
    assert response.status_code == 201
    assert response.json()["email_status"] == "failed"
    with client.app.state.session_factory() as db:
        assert len(list(db.scalars(select(AssignmentRequest)))) == 1


# ----------------------------------------------------------------------------- Vercel Blob storage


def test_blob_storage_saves_privately_and_records_the_pathname(tmp_path, monkeypatch):
    import vercel.blob.sync as blob_sync

    uploads = []

    def fake_put_blob(pathname, body, *, access, content_type=None, **_):
        uploads.append((pathname, len(body), access, content_type))
        return SimpleNamespace(pathname=pathname)

    monkeypatch.setattr(blob_sync, "put_blob", fake_put_blob)
    settings = make_settings(tmp_path, storage_backend="blob")
    files = file_service.validate_files([file_service.IncomingFile("brief.pdf", "application/pdf", pdf_bytes())], settings)
    [meta] = file_service.store_files("AM-20261211-ABC234", files, settings)

    [(pathname, size, access, content_type)] = uploads
    assert pathname == f"requests/AM-20261211-ABC234/{meta['stored_name']}"
    assert access == "private" and content_type == "application/pdf" and size == len(pdf_bytes())
    assert meta["storage"] == "blob" and meta["blob_pathname"] == pathname
    assert not settings.upload_path.exists()  # nothing written to disk


def test_blob_failure_becomes_a_friendly_error(tmp_path, monkeypatch):
    import vercel.blob.sync as blob_sync
    from vercel.blob import BlobError

    def broken_put_blob(*args, **kwargs):
        raise BlobError("no credentials")

    monkeypatch.setattr(blob_sync, "put_blob", broken_put_blob)
    monkeypatch.setattr(blob_sync, "query_blobs", lambda **kwargs: [])
    settings = make_settings(tmp_path, storage_backend="blob")
    files = file_service.validate_files([file_service.IncomingFile("brief.pdf", "application/pdf", pdf_bytes())], settings)
    with pytest.raises(Exception) as exc:
        file_service.store_files("AM-20261211-ABC234", files, settings)
    assert getattr(exc.value, "code", None) == "storage_error"


# ----------------------------------------------------------------------------- visitor IP on Vercel


def fake_request(headers, host="10.0.0.1"):
    return SimpleNamespace(headers=headers, client=SimpleNamespace(host=host))


def test_client_ip_uses_vercel_headers_only_on_vercel(tmp_path):
    headers = {"x-real-ip": "203.0.113.7", "x-forwarded-for": "203.0.113.7, 10.0.0.1"}
    on_vercel = make_settings(tmp_path, vercel=True)
    elsewhere = make_settings(tmp_path)
    assert client_ip(fake_request(headers), on_vercel) == "203.0.113.7"
    assert client_ip(fake_request(headers), elsewhere) == "10.0.0.1"  # headers can be faked without a proxy
