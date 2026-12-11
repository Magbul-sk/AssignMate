"""Security helpers: rate limiting, spam checks, admin auth, input sanitisation, log masking."""

from __future__ import annotations

import hashlib
import hmac
import re
import threading
import time
import unicodedata
from collections import deque
from datetime import datetime, timedelta, timezone

from fastapi import Depends, Header, Request
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.core.dependencies import get_app_settings
from app.core.exceptions import AppError

# --------------------------------------------------------------------------- rate limiting


class SlidingWindowRateLimiter:
    """Small in-memory sliding-window limiter.

    Suitable for a single-process deployment. For multiple workers / instances,
    replace with a shared store (e.g. Redis) or enforce limits at the reverse proxy.
    """

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def hit(self, key: str) -> tuple[bool, int]:
        """Record a hit. Returns (allowed, retry_after_seconds)."""
        now = time.monotonic()
        with self._lock:
            hits = self._hits.setdefault(key, deque())
            while hits and now - hits[0] >= self.window_seconds:
                hits.popleft()
            if len(hits) >= self.max_requests:
                retry_after = int(self.window_seconds - (now - hits[0])) + 1
                return False, retry_after
            hits.append(now)
            if len(self._hits) > 10_000:  # bound memory use
                self._prune(now)
            return True, 0

    def _prune(self, now: float) -> None:
        stale = [k for k, v in self._hits.items() if not v or now - v[-1] >= self.window_seconds]
        for key in stale:
            del self._hits[key]

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class DatabaseRateLimiter:
    """Sliding-window limiter that keeps its counts in the database, so every server instance shares them.

    Needed on Vercel: each instance has its own memory, so the in-memory limiter would only see part of the traffic.
    Only a hash of the IP address is stored, and rows older than the window are deleted as we go.
    """

    def __init__(self, session_factory: sessionmaker[Session], max_requests: int, window_seconds: int) -> None:
        self.session_factory = session_factory
        self.max_requests = max_requests
        self.window_seconds = window_seconds

    @staticmethod
    def _hash(key: str) -> str:
        return hashlib.sha256(f"assignmate-rate-limit:{key}".encode()).hexdigest()

    def hit(self, key: str) -> tuple[bool, int]:
        """Record a hit. Returns (allowed, retry_after_seconds)."""
        from app.models.rate_limit import RateLimitHit

        now = datetime.now(timezone.utc)
        window_start = now - timedelta(seconds=self.window_seconds)
        hashed = self._hash(key)
        with self.session_factory() as db:
            db.execute(delete(RateLimitHit).where(RateLimitHit.created_at < window_start))
            count, oldest = db.execute(
                select(func.count(RateLimitHit.id), func.min(RateLimitHit.created_at)).where(
                    RateLimitHit.key == hashed, RateLimitHit.created_at >= window_start
                )
            ).one()
            if count >= self.max_requests:
                db.commit()
                if oldest is not None and oldest.tzinfo is None:  # SQLite returns naive datetimes
                    oldest = oldest.replace(tzinfo=timezone.utc)
                waited = (now - oldest).total_seconds() if oldest else 0
                return False, max(1, int(self.window_seconds - waited) + 1)
            db.add(RateLimitHit(key=hashed, created_at=now))
            db.commit()
            return True, 0

    def reset(self) -> None:
        from app.models.rate_limit import RateLimitHit

        with self.session_factory() as db:
            db.execute(delete(RateLimitHit))
            db.commit()


def client_ip(request: Request, settings: Settings) -> str:
    if settings.vercel:
        # Vercel's edge network sets x-real-ip / x-forwarded-for to the visitor's real address.
        real_ip = request.headers.get("x-real-ip") or request.headers.get("x-forwarded-for", "").split(",")[0]
        if real_ip.strip():
            return real_ip.strip()
    if settings.trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def enforce_submission_rate_limit(
    request: Request, settings: Settings = Depends(get_app_settings)
) -> None:
    limiter: SlidingWindowRateLimiter | DatabaseRateLimiter = request.app.state.submission_rate_limiter
    allowed, retry_after = limiter.hit(client_ip(request, settings))
    if not allowed:
        raise AppError(
            "Too many requests from your connection. Please wait a few minutes and try again.",
            status_code=429,
            code="rate_limited",
            headers={"Retry-After": str(retry_after)},
        )


# --------------------------------------------------------------------------- spam protection


def honeypot_filled(honeypot: str | None) -> bool:
    """True when the hidden field (invisible to people, tempting to bots) has been filled in."""
    return bool(honeypot and honeypot.strip())


def check_spam_signals(elapsed_seconds: float | None, settings: Settings) -> None:
    """Reject a form completed implausibly fast (or without the timing field)."""
    if elapsed_seconds is None or elapsed_seconds < settings.min_form_fill_seconds:
        raise AppError(
            "Your submission could not be processed. Please review the form and try again.",
            status_code=400,
            code="rejected",
        )


# --------------------------------------------------------------------------- admin auth


def require_admin_token(
    x_admin_token: str | None = Header(default=None),
    settings: Settings = Depends(get_app_settings),
) -> None:
    if not settings.admin_api_token:
        # Admin API disabled entirely when no token is configured.
        raise AppError("Not found.", status_code=404, code="not_found")
    if not x_admin_token or not hmac.compare_digest(x_admin_token, settings.admin_api_token):
        raise AppError("Invalid or missing admin token.", status_code=401, code="unauthorized")


# --------------------------------------------------------------------------- sanitisation

_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f​-‏  ﻿]")
_MULTI_SPACE = re.compile(r"[ \t]+")


def clean_single_line(value: str) -> str:
    value = unicodedata.normalize("NFC", value)
    value = _CONTROL_CHARS.sub("", value).replace("\r", " ").replace("\n", " ")
    return _MULTI_SPACE.sub(" ", value).strip()


def clean_multiline(value: str) -> str:
    value = unicodedata.normalize("NFC", value)
    value = value.replace("\r\n", "\n").replace("\r", "\n")
    value = _CONTROL_CHARS.sub("", value)
    value = re.sub(r"\n{3,}", "\n\n", value)
    return value.strip()


# --------------------------------------------------------------------------- privacy-aware logging


def mask_email(email: str | None) -> str:
    if not email or "@" not in email:
        return "***"
    local, _, domain = email.partition("@")
    return f"{local[:1]}***@{domain}"
