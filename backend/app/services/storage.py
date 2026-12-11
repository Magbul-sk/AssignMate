"""Where uploaded documents are kept, chosen by STORAGE_BACKEND.

* ``local`` - files go into UPLOAD_DIR on this computer (development, or a normal server).
* ``blob``  - files go into a *private* Vercel Blob store (production on Vercel, whose disk is read-only).
  Private blobs cannot be opened by a public link; view them in the Vercel dashboard (Storage -> your store).
"""

from __future__ import annotations

import logging
import shutil
from typing import Protocol

from app.core.config import Settings

logger = logging.getLogger("assignmate.storage")

BLOB_FOLDER = "requests"


class StorageError(Exception):
    """A file could not be saved."""


class FileStorage(Protocol):
    def save(self, reference: str, stored_name: str, data: bytes, content_type: str) -> dict:
        """Save one file and return extra metadata to keep with the request."""

    def remove_request(self, reference: str) -> None:
        """Delete every file of a request (used when saving the request fails)."""


class LocalStorage:
    def __init__(self, settings: Settings) -> None:
        self.root = settings.upload_path

    def save(self, reference: str, stored_name: str, data: bytes, content_type: str) -> dict:
        target_dir = self.root / reference
        try:
            target_dir.mkdir(parents=True, exist_ok=True)
            (target_dir / stored_name).write_bytes(data)
        except OSError as exc:
            raise StorageError(f"Could not write file: {type(exc).__name__}") from exc
        return {"storage": "local"}

    def remove_request(self, reference: str) -> None:
        shutil.rmtree(self.root / reference, ignore_errors=True)


class BlobStorage:
    """Private Vercel Blob store. Credentials come from the environment (BLOB_READ_WRITE_TOKEN, or BLOB_STORE_ID
    plus the OIDC token that Vercel provides when the store is connected to the project)."""

    def save(self, reference: str, stored_name: str, data: bytes, content_type: str) -> dict:
        from vercel.blob import BlobError
        from vercel.blob.sync import put_blob

        pathname = f"{BLOB_FOLDER}/{reference}/{stored_name}"
        try:
            result = put_blob(pathname, data, access="private", content_type=content_type)
        except BlobError as exc:
            raise StorageError(f"Vercel Blob upload failed: {type(exc).__name__}") from exc
        return {"storage": "blob", "blob_pathname": result.pathname}

    def remove_request(self, reference: str) -> None:
        from vercel.blob import BlobError
        from vercel.blob.sync import delete_blob, query_blobs

        try:
            pathnames = [b.pathname for b in query_blobs(prefix=f"{BLOB_FOLDER}/{reference}/")]
            if pathnames:
                delete_blob(pathnames)
        except BlobError:
            logger.exception("Could not clean up Vercel Blob files for %s", reference)


def get_storage(settings: Settings) -> FileStorage:
    if settings.storage_backend == "blob":
        return BlobStorage()
    return LocalStorage(settings)
