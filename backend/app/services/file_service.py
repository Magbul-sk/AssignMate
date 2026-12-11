"""Secure handling of uploaded assignment documents."""

from __future__ import annotations

import io
import logging
import re
import uuid
import zipfile
from dataclasses import dataclass
from pathlib import Path

from app.core.config import Settings
from app.core.exceptions import AppError
from app.services.storage import StorageError, get_storage

logger = logging.getLogger("assignmate.files")

ALLOWED_TYPES: dict[str, set[str]] = {
    ".pdf": {"application/pdf"},
    ".doc": {"application/msword"},
    ".docx": {"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},
}
# Some browsers / operating systems report Office files generically.
GENERIC_MIME_TYPES = {"application/octet-stream", "application/x-zip-compressed", "application/zip", ""}

OLE2_SIGNATURE = bytes.fromhex("D0CF11E0A1B11AE1")
ZIP_SIGNATURE = b"PK\x03\x04"
_SAFE_NAME = re.compile(r"[^A-Za-z0-9 ._()\-]+")


@dataclass(frozen=True)
class IncomingFile:
    filename: str
    content_type: str
    data: bytes


@dataclass(frozen=True)
class ValidatedFile:
    original_name: str
    extension: str
    content_type: str
    data: bytes


def sanitise_filename(filename: str) -> str:
    name = Path(filename.replace("\\", "/")).name  # strip any path components
    name = _SAFE_NAME.sub("_", name).strip(" .") or "document"
    stem, dot, ext = name.rpartition(".")
    if dot and len(name) > 120:
        name = f"{stem[: 120 - len(ext) - 1]}.{ext}"
    return name[:120]


def _signature_matches(extension: str, data: bytes) -> bool:
    if extension == ".pdf":
        return data[:1024].lstrip().startswith(b"%PDF-")
    if extension == ".doc":
        return data.startswith(OLE2_SIGNATURE)
    if extension == ".docx":
        if not data.startswith(ZIP_SIGNATURE):
            return False
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                names = set(archive.namelist())
        except zipfile.BadZipFile:
            return False
        return "word/document.xml" in names and "[Content_Types].xml" in names
    return False


def validate_files(files: list[IncomingFile], settings: Settings) -> list[ValidatedFile]:
    if len(files) > settings.max_upload_files:
        raise AppError(
            f"You can upload up to {settings.max_upload_files} documents.",
            status_code=422,
            code="too_many_files",
            errors=[{"field": "files", "label": "Documents", "message": "Too many files."}],
        )

    validated: list[ValidatedFile] = []
    for incoming in files:
        display_name = sanitise_filename(incoming.filename or "document")

        def reject(message: str, status: int = 422) -> AppError:
            return AppError(
                message,
                status_code=status,
                code="invalid_file",
                errors=[{"field": "files", "label": "Documents", "message": message}],
            )

        extension = Path(display_name).suffix.lower()
        if extension not in ALLOWED_TYPES:
            raise reject(f'"{display_name}" is not supported. Please upload PDF, DOC or DOCX files only.')

        size = len(incoming.data)
        if size == 0:
            raise reject(f'"{display_name}" is empty.')
        if size > settings.max_upload_size_bytes:
            raise reject(
                f'"{display_name}" is larger than the {settings.max_upload_size_mb} MB limit.', status=413
            )

        declared = (incoming.content_type or "").split(";")[0].strip().lower()
        if declared not in ALLOWED_TYPES[extension] and declared not in GENERIC_MIME_TYPES:
            raise reject(f'"{display_name}" has an unexpected file type.')

        if not _signature_matches(extension, incoming.data):
            raise reject(f'"{display_name}" does not appear to be a valid {extension[1:].upper()} document.')

        canonical_type = next(iter(ALLOWED_TYPES[extension]))
        validated.append(ValidatedFile(display_name, extension, canonical_type, incoming.data))

    total = sum(len(item.data) for item in validated)
    if total > settings.max_total_upload_bytes:
        limit_mb = settings.max_total_upload_bytes / (1024 * 1024)
        message = f"Your documents add up to more than {limit_mb:g} MB. Please upload fewer or smaller files."
        raise AppError(
            message,
            status_code=413,
            code="invalid_file",
            errors=[{"field": "files", "label": "Documents", "message": message}],
        )
    return validated


def store_files(reference: str, files: list[ValidatedFile], settings: Settings) -> list[dict]:
    """Save files under random names (local folder or Vercel Blob, see storage.py). Returns metadata."""
    if not files:
        return []
    storage = get_storage(settings)
    metadata: list[dict] = []
    try:
        for item in files:
            stored_name = f"{uuid.uuid4().hex}{item.extension}"
            location = storage.save(reference, stored_name, item.data, item.content_type)
            metadata.append(
                {
                    "original_name": item.original_name,
                    "stored_name": stored_name,
                    "size_bytes": len(item.data),
                    "content_type": item.content_type,
                    **location,
                }
            )
    except StorageError:
        remove_request_files(reference, settings)
        logger.exception("Failed to store uploaded files for %s", reference)
        raise AppError(
            "We could not save your documents. Please try again.", status_code=500, code="storage_error"
        ) from None
    return metadata


def remove_request_files(reference: str, settings: Settings) -> None:
    get_storage(settings).remove_request(reference)


def stored_file_path(reference: str, stored_name: str, settings: Settings) -> Path:
    """Location of a file kept in local storage."""
    return settings.upload_path / reference / stored_name
