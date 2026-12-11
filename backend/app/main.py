"""AssignMate FastAPI application entry point.

Run locally with:  poetry run uvicorn app.main:app --reload --reload-include .env
On Vercel this module is the entrypoint of the backend service (see vercel.json): Vercel imports `app` from here.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.middleware import BodySizeLimitMiddleware, SecurityHeadersMiddleware
from app.core.security import DatabaseRateLimiter, SlidingWindowRateLimiter
from app.database.database import build_engine, build_session_factory
from app.services import request_service
from app.services.email_service import EmailSender, EmailService

logger = logging.getLogger("assignmate")

# How soon after start-up the first automatic retry runs (picks up anything missed while the server was off).
FIRST_RETRY_DELAY_SECONDS = 30


def _resend_due_once(app: FastAPI) -> None:
    with app.state.session_factory() as db:
        request_service.resend_due_notifications(
            db, settings=app.state.settings, email_service=app.state.email_service
        )


async def _email_retry_loop(app: FastAPI) -> None:
    """Runs for as long as the backend runs: resends any emails that did not go out."""
    interval = app.state.settings.email_retry_interval_seconds
    await asyncio.sleep(min(FIRST_RETRY_DELAY_SECONDS, interval))
    while True:
        try:
            await asyncio.to_thread(_resend_due_once, app)
        except Exception:  # keep the loop alive whatever happens
            logger.exception("Automatic email retry failed")
        await asyncio.sleep(interval)


def create_app(settings: Settings | None = None, email_sender: EmailSender | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings.log_level)
    problems = settings.deployment_problems()
    if problems:
        # Fail loudly at start-up (visible in the Vercel logs) instead of failing on the first student's request.
        raise RuntimeError("AssignMate cannot start on Vercel: " + " ".join(problems))

    database_url = settings.resolved_database_url
    engine = build_engine(database_url)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        # No database migrations here: run `alembic upgrade head` yourself (see DEPLOYMENT.md).
        if settings.storage_backend == "local":
            settings.upload_path.mkdir(parents=True, exist_ok=True)
        logger.info(
            "%s API started (env=%s, vercel=%s, email_configured=%s, email_mode=%s, storage=%s, rate_limit=%s,"
            " currency=%s)",
            settings.app_name,
            settings.app_env,
            settings.vercel,
            settings.email_configured,
            settings.email_send_mode,
            settings.storage_backend,
            settings.rate_limit_backend,
            settings.currency_code or "unconfirmed",
        )
        if not settings.email_configured:
            logger.warning("SMTP is not configured - requests will be saved but no emails will be sent.")

        retry_task = None
        # A timer loop needs a server that keeps running. On Vercel, instances are paused between requests, so the
        # daily cron job (/api/cron/resend-emails) does this job instead.
        if settings.email_retry_interval_seconds > 0 and settings.email_configured and not settings.vercel:
            retry_task = asyncio.create_task(_email_retry_loop(app))
        app.state.email_retry_task = retry_task
        yield
        if retry_task is not None:
            retry_task.cancel()
            with suppress(asyncio.CancelledError):
                await retry_task
        engine.dispose()

    app = FastAPI(
        title=f"{settings.app_name} API",
        version="1.0.0",
        description="Academic support request intake for AssignMate.",
        lifespan=lifespan,
        docs_url=None if settings.is_production else "/api/docs",
        redoc_url=None,
        openapi_url=None if settings.is_production else "/api/openapi.json",
    )

    app.state.settings = settings
    app.state.engine = engine
    app.state.session_factory = build_session_factory(engine)
    app.state.email_service = EmailService(settings, sender=email_sender)
    if settings.rate_limit_backend == "database":
        # Shared by every server instance (needed on Vercel, where each instance has its own memory).
        app.state.submission_rate_limiter = DatabaseRateLimiter(
            app.state.session_factory, settings.rate_limit_requests, settings.rate_limit_window_seconds
        )
    else:
        app.state.submission_rate_limiter = SlidingWindowRateLimiter(
            settings.rate_limit_requests, settings.rate_limit_window_seconds
        )

    # Middleware (last added = outermost)
    app.add_middleware(BodySizeLimitMiddleware, max_bytes=settings.max_request_body_bytes)
    app.add_middleware(SecurityHeadersMiddleware, hsts=settings.is_production)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
        max_age=600,
    )

    register_exception_handlers(app)
    app.include_router(api_router)

    @app.get("/", include_in_schema=False)
    def root() -> dict:
        return {"service": f"{settings.app_name} API", "health": "/api/health"}

    return app


app = create_app()
