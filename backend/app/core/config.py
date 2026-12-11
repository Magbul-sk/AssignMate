"""Application configuration loaded from environment variables / backend/.env."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_env: str = "development"
    app_name: str = "AssignMate"
    log_level: str = "INFO"

    # Local default: a SQLite file. In production: a hosted Postgres URL (use the *pooled* one, e.g. Neon's DATABASE_URL).
    database_url: str = "sqlite:///./assignmate.db"

    # Vercel sets VERCEL=1 for every deployment. We use it to switch off things that need a long-running server.
    vercel: bool = False

    frontend_origin: str = "http://localhost:5173"

    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_timeout_seconds: int = 20
    # The site owner's ("author's") inbox for new submissions. Read from AUTHOR_EMAIL, or ADMIN_EMAIL.
    admin_email: str = Field(default="", validation_alias=AliasChoices("author_email", "admin_email"))
    email_from_name: str = "AssignMate"

    # Automatic resending of emails that did not go out (Gmail down, wrong password, server restarted...).
    # Every EMAIL_RETRY_INTERVAL_SECONDS the backend retries such requests; 0 turns this off.
    email_retry_interval_seconds: int = 300
    # "background": send after the reply (best for a normal server). "inline": send before replying - use this on
    # Vercel, where work after the reply is not guaranteed to run. Either way a failed send never fails the request.
    email_send_mode: Literal["background", "inline"] = "background"
    # Shared secret for /api/cron/resend-emails. Vercel Cron sends it as "Authorization: Bearer <CRON_SECRET>".
    cron_secret: str = ""
    # Give up on a request after this many attempts (`app.cli retry-emails` can still resend it by hand).
    email_max_attempts: int = 5
    # Leave brand-new requests alone for this long: their first send is still in progress.
    email_retry_min_age_seconds: int = 120

    currency_code: str = ""
    currency_symbol: str = ""

    whatsapp_number: str = ""
    contact_email: str = ""

    max_upload_size_mb: int = 10
    max_upload_files: int = 5
    # Limit for all files of one request together (0 = no extra limit). Vercel accepts request bodies of at most
    # 4.5 MB, so set this to 4 there.
    max_total_upload_mb: float = 0
    # Where uploaded documents are kept: "local" = the UPLOAD_DIR folder, "blob" = a private Vercel Blob store
    # (needs BLOB_READ_WRITE_TOKEN, or the BLOB_STORE_ID that Vercel adds when the store is connected).
    storage_backend: Literal["local", "blob"] = "local"
    upload_dir: str = "./uploads"

    # "memory": counts kept inside this one process (fine locally). "database": counts kept in the database, so
    # they are shared by every server instance (needed on Vercel).
    rate_limit_backend: Literal["memory", "database"] = "memory"
    rate_limit_requests: int = 5
    rate_limit_window_seconds: int = 600
    min_form_fill_seconds: int = 5
    trust_proxy_headers: bool = False

    admin_api_token: str = ""

    # ---------------------------------------------------------------- validators
    @field_validator("smtp_password", mode="before")
    @classmethod
    def _strip_app_password(cls, value: object) -> object:
        # Gmail displays App Passwords in groups of four ("abcd efgh ijkl mnop").
        return value.replace(" ", "") if isinstance(value, str) else value

    @field_validator("whatsapp_number", mode="before")
    @classmethod
    def _digits_only(cls, value: object) -> object:
        if isinstance(value, str):
            return "".join(ch for ch in value if ch.isdigit())
        return value

    @field_validator(
        "smtp_user", "admin_email", "contact_email", "currency_code", "currency_symbol", mode="before"
    )
    @classmethod
    def _strip(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("storage_backend", "rate_limit_backend", "email_send_mode", mode="before")
    @classmethod
    def _lower(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("max_total_upload_mb")
    @classmethod
    def _not_negative(cls, value: float) -> float:
        if value < 0:
            raise ValueError("must be 0 (no limit) or more")
        return value

    @field_validator("max_upload_size_mb", "max_upload_files")
    @classmethod
    def _positive(cls, value: int) -> int:
        if value < 1:
            raise ValueError("must be at least 1")
        return value

    # ---------------------------------------------------------------- helpers
    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.frontend_origin.split(",") if o.strip()]

    @property
    def email_configured(self) -> bool:
        return bool(self.smtp_host and self.smtp_user and self.smtp_password and self.admin_email)

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def max_total_upload_bytes(self) -> int:
        """All files of one request together."""
        every_file_full = self.max_upload_size_bytes * self.max_upload_files
        if self.max_total_upload_mb > 0:
            return min(int(self.max_total_upload_mb * 1024 * 1024), every_file_full)
        return every_file_full

    @property
    def max_request_body_bytes(self) -> int:
        # All files plus room for the text fields and the multipart wrapping.
        return self.max_total_upload_bytes + 256 * 1024

    def deployment_problems(self) -> list[str]:
        """Settings that cannot work on Vercel (read-only disk, no shared memory). Empty when everything is fine."""
        if not self.vercel:
            return []
        problems = []
        if self.database_url.startswith("sqlite"):
            problems.append("DATABASE_URL must point to a hosted Postgres database (SQLite files are lost on Vercel).")
        if self.storage_backend != "blob":
            problems.append("STORAGE_BACKEND must be 'blob' (Vercel's disk is read-only).")
        return problems

    @property
    def resolved_database_url(self) -> str:
        """Resolve relative SQLite paths against the backend folder; make Postgres URLs use psycopg 3 and SSL."""
        prefix = "sqlite:///"
        url = self.database_url.strip()
        if url.startswith(("postgres://", "postgresql://", "postgresql+psycopg://")):
            return _postgres_url(url)
        if url.startswith(prefix) and not url.startswith("sqlite:////") and ":memory:" not in url:
            raw = url[len(prefix):]
            path = Path(raw)
            if not path.is_absolute():
                path = (BACKEND_DIR / path).resolve()
            return f"{prefix}{path.as_posix()}"
        return url

    @property
    def upload_path(self) -> Path:
        path = Path(self.upload_dir)
        return path if path.is_absolute() else (BACKEND_DIR / path).resolve()


_LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", ""}


def _postgres_url(url: str) -> str:
    """Hosted providers give "postgres://..." or "postgresql://..."; SQLAlchemy needs to be told to use psycopg 3.
    SSL is required for any database that is not on this machine, unless the URL already says otherwise."""
    _, rest = url.split("://", 1)
    url = f"postgresql+psycopg://{rest}"
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query, keep_blank_values=True))
    if "sslmode" not in query and (parts.hostname or "") not in _LOCAL_HOSTS:
        query["sslmode"] = "require"
    return urlunsplit(parts._replace(query=urlencode(query)))


@lru_cache
def get_settings() -> Settings:
    return Settings()
