"""Logging configuration."""

from __future__ import annotations

import logging
import sys


def configure_logging(level: str = "INFO") -> None:
    root = logging.getLogger()
    if getattr(root, "_assignmate_configured", False):
        root.setLevel(level.upper())
        return
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)-8s %(name)s: %(message)s"))
    root.addHandler(handler)
    root.setLevel(level.upper())
    root._assignmate_configured = True  # type: ignore[attr-defined]
    # uvicorn's access log records client IPs and URLs; keep it but avoid duplicate output.
    logging.getLogger("uvicorn.access").propagate = False
