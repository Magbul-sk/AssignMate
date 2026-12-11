import re

from sqlalchemy import select

from app.models.assignment_request import AssignmentRequest

from .conftest import docx_bytes, pdf_bytes, valid_form

REF = re.compile(r"^AM-\d{8}-[A-Z0-9]{6}$")


def submit(client, files=None, **overrides):
    return client.post("/api/requests", data=valid_form(**overrides), files=files or [])


def db_rows(client):
    with client.app.state.session_factory() as db:
        return list(db.scalars(select(AssignmentRequest)))


# ----------------------------------------------------------------------------- happy path


def test_create_request_persists_and_notifies(client, sender, settings):
    files = [
        ("files", ("brief.pdf", pdf_bytes(), "application/pdf")),
        ("files", ("rubric.docx", docx_bytes(), "application/octet-stream")),
    ]
    response = submit(client, files=files)
    assert response.status_code == 201, response.text
    body = response.json()

    assert REF.match(body["reference_number"])
    assert body["estimated_price"] == 65
    assert "additional_amount" not in body
    assert body["currency_symbol"] == "£"
    # The reply is sent BEFORE the emails (they go out as a background task), so it can't claim delivery.
    assert body["email_status"] == "pending"
    assert body["admin_notified"] is False
    assert body["confirmation_email_sent"] is False
    assert "should arrive shortly" in body["message"]
    assert [f["name"] for f in body["uploaded_files"]] == ["brief.pdf", "rubric.docx"]

    rows = db_rows(client)
    assert len(rows) == 1
    row = rows[0]
    assert row.email == "ada@example.com"
    assert row.whatsapp_number == "7700900123"
    assert row.support_types == ["assignment_guidance", "proofreading"]
    assert row.estimated_price == 65
    assert row.currency == "GBP"
    assert row.email_status == "sent"
    assert row.email_attempts == 1
    for meta in row.uploaded_files:
        stored = settings.upload_path / row.reference_number / meta["stored_name"]
        assert stored.exists()
        assert meta["stored_name"] != meta["original_name"]  # random server-side names

    admin_msg, student_msg = sender.sent
    ref = body["reference_number"]
    assert admin_msg["To"] == "admin@example.com"
    assert admin_msg["Subject"] == "New form submission from Ada Lovelace"
    assert admin_msg["Reply-To"] == "ada@example.com"
    assert student_msg["To"] == "ada@example.com"
    assert student_msg["Subject"] == f"Your AssignMate Request Has Been Received – {ref}"

    admin_html = admin_msg.get_body(("html",)).get_content()
    for expected in ["Ada Lovelace", "ada@example.com", "+44 7700900123", "Computer Science 101",
                     "Analytical Engines", "40%", "17:00", "Individual Project", "£65", "£25", "GBP",
                     "brief.pdf"]:
        assert expected in admin_html, expected

    student_html = student_msg.get_body(("html",)).get_content()
    assert ref in student_html
    assert "£65" in student_html
    assert "under review" in student_html
    assert "negotiable" in student_html
    # Students only see the estimate, never the pricing formula.
    assert "£25" not in student_html
    assert "Additional amount" not in student_html
    student_text = student_msg.get_body(("plain",)).get_content()
    assert "negotiable" in student_text
    assert "Additional amount" not in student_text


def test_price_sent_by_client_is_ignored(client):
    data = valid_form(weightage="10")
    data["estimated_price"] = "1"
    response = client.post("/api/requests", data=data)
    assert response.status_code == 201
    assert response.json()["estimated_price"] == 35


def test_optional_fields_can_be_omitted(client):
    response = submit(client, assignment_title=None, additional_notes=None)
    assert response.status_code == 201, response.text
    row = db_rows(client)[0]
    assert row.assignment_title is None
    assert row.additional_notes is None


def test_submission_time_is_required(client):
    response = submit(client, submission_time=None)
    assert response.status_code == 422
    assert {e["field"] for e in response.json()["errors"]} == {"submission_time"}


def test_html_in_inputs_is_escaped_in_email(client, sender):
    response = submit(client, assignment_description="<script>alert('x')</script> please help me with this")
    assert response.status_code == 201
    html = sender.sent[0].get_body(("html",)).get_content()
    assert "<script>" not in html
    assert "&lt;script&gt;" in html


def test_reference_numbers_are_unique(client):
    refs = {submit(client).json()["reference_number"] for _ in range(10)}
    assert len(refs) == 10


def test_status_lookup_returns_no_personal_data(client):
    ref = submit(client).json()["reference_number"]
    response = client.get(f"/api/requests/{ref}")
    assert response.status_code == 200
    body = response.json()
    assert body["reference_number"] == ref
    assert body["estimated_price"] == 65
    assert "email" not in body and "full_name" not in body
    assert "ada@example.com" not in response.text


def test_status_lookup_unknown_reference(client):
    assert client.get("/api/requests/AM-20260101-ZZZZZZ").status_code == 404
    assert client.get("/api/requests/../../etc").status_code == 404


# ----------------------------------------------------------------------------- validation


def test_missing_required_fields(client):
    response = client.post("/api/requests", data={"full_name": "Ada", "form_elapsed_seconds": "30"})
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "validation_error"
    fields = {e["field"] for e in body["errors"]}
    assert {"email", "subject", "weightage", "support_types"} <= fields
    assert db_rows(client) == []


def test_weightage_out_of_range(client):
    for value in ("0", "101", "abc"):
        response = submit(client, weightage=value)
        assert response.status_code == 422
        assert response.json()["errors"][0]["field"] == "weightage"


def test_terms_must_be_accepted(client):
    response = submit(client, accepted_terms="false")
    assert response.status_code == 422


def test_invalid_file_rejected_and_nothing_saved(client, settings, sender):
    files = [("files", ("brief.pdf", b"not really a pdf", "application/pdf"))]
    response = submit(client, files=files)
    assert response.status_code == 422
    assert response.json()["code"] == "invalid_file"
    assert db_rows(client) == []
    assert sender.sent == []


def test_too_many_files_rejected(client):
    files = [("files", (f"b{i}.pdf", pdf_bytes(), "application/pdf")) for i in range(4)]
    response = submit(client, files=files)
    assert response.status_code == 422


def test_request_body_too_large_rejected(client):
    huge = pdf_bytes() + b"0" * (5 * 1024 * 1024)
    response = submit(client, files=[("files", ("huge.pdf", huge, "application/pdf"))])
    assert response.status_code == 413


# ----------------------------------------------------------------------------- spam & rate limit


def test_honeypot_pretends_success_but_saves_and_sends_nothing(client, sender):
    response = submit(client, company_website="http://spam.example")
    assert response.status_code == 201
    assert REF.match(response.json()["reference_number"])
    assert db_rows(client) == []
    assert sender.sent == []


def test_too_fast_submission_rejected(client):
    assert submit(client, form_elapsed_seconds="1").status_code == 400
    assert submit(client, form_elapsed_seconds=None).status_code == 400


def test_rate_limit(make_client):
    client = make_client(rate_limit_requests=2)
    assert submit(client).status_code == 201
    assert submit(client).status_code == 201
    response = submit(client)
    assert response.status_code == 429
    assert "Retry-After" in response.headers


# ----------------------------------------------------------------------------- email failures


def test_email_failure_keeps_request_and_reports_honestly(client, sender):
    sender.fail_all = True
    response = submit(client)
    assert response.status_code == 201  # the student still sees success: the request is saved
    row = db_rows(client)[0]
    assert row.email_status == "failed"
    assert row.last_email_error


def test_partial_failure_only_student(client, sender):
    sender.fail_for = {"ada@example.com"}
    assert submit(client).status_code == 201
    row = db_rows(client)[0]
    assert row.email_status == "partial"
    assert row.admin_email_sent_at is not None
    assert row.student_email_sent_at is None


def test_unexpected_email_error_is_logged_and_recorded(client, sender, monkeypatch):
    def boom(_message):
        raise RuntimeError("template exploded")

    monkeypatch.setattr(sender, "send", boom)
    assert submit(client).status_code == 201
    row = db_rows(client)[0]
    assert row.email_status == "failed"
    assert row.last_email_error == "Unexpected error while sending notifications"


def test_email_not_configured(make_client, sender):
    client = make_client(smtp_user="", smtp_password="")
    body = submit(client).json()
    assert body["email_status"] == "not_configured"
    assert "experiencing a problem" in body["message"]
    assert sender.sent == []
    assert len(db_rows(client)) == 1


def test_retry_sends_only_missing_notifications(make_client, sender):
    client = make_client(admin_api_token="secret-token")
    sender.fail_for = {"ada@example.com"}
    ref = submit(client).json()["reference_number"]
    assert sender.subjects() == ["New form submission from Ada Lovelace"]

    sender.fail_for = set()
    response = client.post("/api/admin/notifications/retry", headers={"X-Admin-Token": "secret-token"})
    assert response.status_code == 200
    assert response.json() == {"processed": 1, "fully_sent": 1, "still_failing": 0, "references": [ref]}
    # admin email was not duplicated
    assert sender.subjects()[1] == f"Your AssignMate Request Has Been Received – {ref}"
    assert len(sender.sent) == 2
    row = db_rows(client)[0]
    assert row.email_status == "sent"
    assert row.email_attempts == 2


def test_admin_endpoint_requires_token(make_client):
    client = make_client(admin_api_token="secret-token")
    assert client.post("/api/admin/notifications/retry").status_code == 401
    assert client.post("/api/admin/notifications/retry", headers={"X-Admin-Token": "wrong"}).status_code == 401


def test_admin_endpoint_disabled_without_token(client):
    assert client.post("/api/admin/notifications/retry", headers={"X-Admin-Token": "x"}).status_code == 404
