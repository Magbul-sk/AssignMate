"""Unique, human-friendly request reference numbers, e.g. ``AM-20261205-7KQ4XP``."""

from __future__ import annotations

import secrets
from collections.abc import Callable
from datetime import datetime, timezone

# No 0/O/1/I/L to avoid confusion when read aloud or typed from WhatsApp.
ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
SUFFIX_LENGTH = 6


def generate_reference(now: datetime | None = None) -> str:
    now = now or datetime.now(timezone.utc)
    suffix = "".join(secrets.choice(ALPHABET) for _ in range(SUFFIX_LENGTH))
    return f"AM-{now:%Y%m%d}-{suffix}"


def generate_unique_reference(exists: Callable[[str], bool], max_attempts: int = 10) -> str:
    """Generate a reference that ``exists`` reports as unused."""
    for _ in range(max_attempts):
        candidate = generate_reference()
        if not exists(candidate):
            return candidate
    raise RuntimeError("Could not generate a unique reference number")
