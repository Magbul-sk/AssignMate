"""Automatic resending of emails that did not go out."""

import time
from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.models.assignment_request import AssignmentRequest
from app.services import request_service

from .conftest import valid_form


def submit(client):
    response = client.post("/api/requests", data=valid_form())
    assert response.status_code == 201, response.text
    return response.json()["reference_number"]


def row(client, ref):
    with client.app.state.session_factory() as db:
        return db.scalar(select(AssignmentRequest).where(AssignmentRequest.reference_number == ref))


def resend(client, *, minutes_later=5):
    app = client.app
    with app.state.session_factory() as db:
        return request_service.resend_due_notifications(
            db,
            settings=app.state.settings,
            email_service=app.state.email_service,
            now=datetime.now(timezone.utc) + timedelta(minutes=minutes_later),
        )


def test_failed_email_is_resent_automatically(client, sender):
    sender.fail_all = True
    ref = submit(client)
    assert row(client, ref).email_status == "failed"

    sender.fail_all = False  # e.g. Gmail is reachable again
    assert [r.reference_number for r in resend(client)] == [ref]
    assert row(client, ref).email_status == "sent"
    assert sender.subjects()[0] == "New form submission from Ada Lovelace"
    assert resend(client) == []  # nothing left to do, nothing sent twice
    assert len(sender.sent) == 2


def test_brand_new_requests_are_left_alone(client, sender):
    sender.fail_all = True
    submit(client)
    sender.fail_all = False
    assert resend(client, minutes_later=0) == []  # its first send may still be in progress


def test_gives_up_after_max_attempts(make_client, sender):
    client = make_client(email_max_attempts=2)
    sender.fail_all = True
    ref = submit(client)  # attempt 1
    resend(client)  # attempt 2
    assert row(client, ref).email_attempts == 2
    sender.fail_all = False
    assert resend(client) == []
    assert row(client, ref).email_status == "failed"


def test_requests_saved_before_email_was_set_up_are_sent_later(make_client, sender, tmp_path):
    unconfigured = make_client(smtp_password="")
    ref = submit(unconfigured)
    assert row(unconfigured, ref).email_status == "not_configured"

    configured = make_client()  # same database, now with the password - like a restart after setup
    resend(configured)
    assert row(configured, ref).email_status == "sent"


def test_running_backend_retries_on_its_own(make_client, sender):
    client = make_client(email_retry_interval_seconds=1, email_retry_min_age_seconds=0)
    assert client.app.state.email_retry_task is not None
    sender.fail_all = True
    ref = submit(client)
    sender.fail_all = False

    deadline = time.monotonic() + 10
    while row(client, ref).email_status != "sent" and time.monotonic() < deadline:
        time.sleep(0.2)
    assert row(client, ref).email_status == "sent"
