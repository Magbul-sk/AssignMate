"""The public "students helped" counter."""

from .conftest import valid_form


def stats(client):
    response = client.get("/api/stats")
    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "no-store"
    return response.json()


def test_starts_at_zero(client):
    assert stats(client) == {"students_helped": 0, "requests_received": 0}


def test_updates_on_every_submission_and_counts_each_student_once(client):
    client.post("/api/requests", data=valid_form(email="ada@example.com"))
    assert stats(client) == {"students_helped": 1, "requests_received": 1}

    client.post("/api/requests", data=valid_form(email="ADA@example.com"))  # same student again
    assert stats(client) == {"students_helped": 1, "requests_received": 2}

    client.post("/api/requests", data=valid_form(email="grace@example.com"))
    assert stats(client) == {"students_helped": 2, "requests_received": 3}


def test_spam_and_invalid_submissions_are_not_counted(client):
    client.post("/api/requests", data=valid_form(company_website="http://spam.example"))
    client.post("/api/requests", data=valid_form(weightage="0"))
    assert stats(client) == {"students_helped": 0, "requests_received": 0}


def test_counter_survives_a_restart(make_client):
    first = make_client()
    first.post("/api/requests", data=valid_form())
    second = make_client()  # same database file, fresh app - like restarting the backend
    assert stats(second)["students_helped"] == 1
