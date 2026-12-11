from datetime import date, timedelta

import pytest
from pydantic import ValidationError

from app.schemas.assignment_request import AssignmentRequestCreate
from app.services.file_service import IncomingFile, sanitise_filename, validate_files

from .conftest import doc_bytes, docx_bytes, make_settings, pdf_bytes


def payload(**overrides):
    data = {
        "full_name": "Ada Lovelace",
        "email": "ada@example.com",
        "country_code": "+44",
        "whatsapp_number": "7700900123",
        "subject": "Maths",
        "weightage": 40,
        "submission_date": (date.today() + timedelta(days=3)).isoformat(),
        "submission_time": "23:59",
        "project_type": "group",
        "support_types": ["tutoring"],
        "assignment_description": "A detailed description of what I need help with.",
        "accepted_terms": True,
    }
    data.update(overrides)
    return data


def test_valid_payload_is_normalised():
    model = AssignmentRequestCreate.model_validate(
        payload(full_name="  Ada   Lovelace\x00 ", email=" ADA@Example.COM ", whatsapp_number="(7700) 900-123",
                country_code="44", support_types=["tutoring", "tutoring", "other"])
    )
    assert model.full_name == "Ada Lovelace"
    assert model.email == "ada@example.com"
    assert model.whatsapp_number == "7700900123"
    assert model.country_code == "+44"
    assert [s.value for s in model.support_types] == ["tutoring", "other"]


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("full_name", ""),
        ("full_name", "12345"),
        ("email", "not-an-email"),
        ("country_code", "+0"),
        ("country_code", "abc"),
        ("whatsapp_number", "123"),
        ("whatsapp_number", "+447700900123"),
        ("whatsapp_number", "77009abc"),
        ("subject", ""),
        ("weightage", 0),
        ("weightage", 101),
        ("weightage", "forty"),
        ("submission_date", (date.today() - timedelta(days=5)).isoformat()),
        ("submission_date", (date.today() + timedelta(days=1000)).isoformat()),
        ("submission_time", None),
        ("submission_time", "25:99"),
        ("project_type", "solo"),
        ("support_types", []),
        ("support_types", ["hacking"]),
        ("assignment_description", "too short"),
        ("accepted_terms", False),
    ],
)
def test_invalid_values_rejected(field, value):
    with pytest.raises(ValidationError):
        AssignmentRequestCreate.model_validate(payload(**{field: value}))


def test_price_cannot_be_injected():
    with pytest.raises(ValidationError):
        AssignmentRequestCreate.model_validate(payload(estimated_price=1))


def test_sanitise_filename_strips_paths_and_odd_characters():
    assert sanitise_filename("../../etc/passwd.pdf") == "passwd.pdf"
    assert sanitise_filename("C:\\Users\\me\\brief<script>.docx") == "brief_script_.docx"
    assert len(sanitise_filename("a" * 300 + ".pdf")) <= 120
    assert sanitise_filename("a" * 300 + ".pdf").endswith(".pdf")


def test_valid_documents_accepted(tmp_path):
    settings = make_settings(tmp_path)
    files = [
        IncomingFile("brief.pdf", "application/pdf", pdf_bytes()),
        IncomingFile("brief.docx", "application/octet-stream", docx_bytes()),
        IncomingFile("brief.doc", "application/msword", doc_bytes()),
    ]
    result = validate_files(files, settings)
    assert [f.extension for f in result] == [".pdf", ".docx", ".doc"]


@pytest.mark.parametrize(
    ("name", "ctype", "data"),
    [
        ("malware.exe", "application/octet-stream", b"MZ\x90\x00"),
        ("fake.pdf", "application/pdf", b"<html>not a pdf</html>"),
        ("fake.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", b"PK\x03\x04junk"),
        ("image.pdf", "image/png", pdf_bytes()),
        ("empty.pdf", "application/pdf", b""),
    ],
)
def test_invalid_documents_rejected(tmp_path, name, ctype, data):
    from app.core.exceptions import AppError

    with pytest.raises(AppError):
        validate_files([IncomingFile(name, ctype, data)], make_settings(tmp_path))


def test_oversized_document_rejected(tmp_path):
    from app.core.exceptions import AppError

    settings = make_settings(tmp_path, max_upload_size_mb=1)
    big = pdf_bytes() + b"0" * (1024 * 1024)
    with pytest.raises(AppError) as exc:
        validate_files([IncomingFile("big.pdf", "application/pdf", big)], settings)
    assert exc.value.status_code == 413
