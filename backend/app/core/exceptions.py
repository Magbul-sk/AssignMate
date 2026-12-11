"""Application exceptions and centralised exception handlers."""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("assignmate.errors")


class AppError(Exception):
    """An error whose message is safe to show to the end user."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 400,
        code: str = "bad_request",
        errors: list[dict] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.errors = errors or []
        self.headers = headers


FIELD_LABELS = {
    "full_name": "Full name",
    "email": "Email address",
    "country_code": "Country code",
    "whatsapp_number": "WhatsApp number",
    "subject": "Subject / module name",
    "assignment_title": "Assignment title",
    "weightage": "Assignment weightage",
    "submission_date": "Submission date",
    "submission_time": "Submission time",
    "project_type": "Project type",
    "support_types": "Support type",
    "assignment_description": "Assignment description",
    "additional_notes": "Additional notes",
    "accepted_terms": "Confirmation",
    "files": "Documents",
}


def _friendly_errors(raw_errors: list[dict]) -> list[dict]:
    friendly = []
    for err in raw_errors:
        loc = [str(part) for part in err.get("loc", []) if part not in ("body", "query", "path")]
        field = loc[0] if loc else "request"
        message = str(err.get("msg", "Invalid value"))
        message = message.removeprefix("Value error, ")
        friendly.append(
            {"field": field, "label": FIELD_LABELS.get(field, field.replace("_", " ").capitalize()), "message": message}
        )
    return friendly


def _payload(message: str, code: str, errors: list[dict] | None = None) -> dict:
    body: dict = {"detail": message, "code": code}
    if errors:
        body["errors"] = errors
    return body


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_payload(exc.message, exc.code, exc.errors),
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content=_payload(
                "Some of the information provided is invalid. Please review the highlighted fields.",
                "validation_error",
                _friendly_errors(list(exc.errors())),
            ),
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request could not be processed."
        return JSONResponse(
            status_code=exc.status_code,
            content=_payload(message, "http_error"),
            headers=getattr(exc, "headers", None),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        # Full details go to the server log only - never to the client.
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content=_payload("Something went wrong on our side. Please try again shortly.", "server_error"),
        )
