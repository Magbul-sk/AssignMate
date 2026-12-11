from app.core.config import Settings


def test_author_email_is_read_from_env(monkeypatch):
    monkeypatch.delenv("ADMIN_EMAIL", raising=False)
    monkeypatch.setenv("AUTHOR_EMAIL", "author@example.com")
    assert Settings(_env_file=None).admin_email == "author@example.com"


def test_admin_email_still_works_as_older_name(monkeypatch):
    monkeypatch.delenv("AUTHOR_EMAIL", raising=False)
    monkeypatch.setenv("ADMIN_EMAIL", "admin@example.com")
    assert Settings(_env_file=None).admin_email == "admin@example.com"
