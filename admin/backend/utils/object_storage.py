from __future__ import annotations

import mimetypes
import os
from pathlib import Path, PurePosixPath
import unicodedata
from urllib.parse import quote

from fastapi import HTTPException
from fastapi.responses import Response


class ObjectNotFoundError(FileNotFoundError):
    pass


def _safe_key(key: str) -> str:
    path = PurePosixPath(key.strip("/"))
    if not path.parts or any(part in {"", ".", ".."} for part in path.parts):
        raise ValueError("Nieprawidłowy klucz obiektu")
    return path.as_posix()


def _content_disposition(filename: str) -> str:
    safe_filename = Path(filename).name
    normalized = unicodedata.normalize("NFKD", safe_filename)
    ascii_name = normalized.encode("ascii", "ignore").decode("ascii").strip() or "download"
    ascii_name = ascii_name.replace('"', "'")
    return f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(safe_filename)}"


class ObjectStorage:
    """Private object storage with a local demo backend and an S3-compatible backend."""

    def __init__(self) -> None:
        self.backend = os.getenv("OBJECT_STORAGE_BACKEND", "local").strip().lower()
        default_root = Path(__file__).resolve().parents[1] / "uploads" / "private"
        self.local_root = Path(os.getenv("OBJECT_STORAGE_LOCAL_ROOT", str(default_root))).resolve()
        if self.backend not in {"local", "s3"}:
            raise RuntimeError("OBJECT_STORAGE_BACKEND musi mieć wartość local albo s3")

    def _local_path(self, key: str) -> Path:
        normalized = _safe_key(key)
        path = (self.local_root / normalized).resolve()
        if self.local_root != path and self.local_root not in path.parents:
            raise ValueError("Nieprawidłowy klucz obiektu")
        return path

    def _s3_settings(self) -> dict[str, str | None]:
        settings = {
            "bucket": os.getenv("S3_BUCKET"),
            "endpoint_url": os.getenv("S3_ENDPOINT_URL") or None,
            "region_name": os.getenv("S3_REGION") or "eu-central-1",
            "aws_access_key_id": os.getenv("S3_ACCESS_KEY_ID"),
            "aws_secret_access_key": os.getenv("S3_SECRET_ACCESS_KEY"),
            "aws_session_token": os.getenv("S3_SESSION_TOKEN"),
        }
        if not settings["bucket"]:
            raise RuntimeError("Brak S3_BUCKET dla OBJECT_STORAGE_BACKEND=s3")
        if bool(settings["aws_access_key_id"]) != bool(settings["aws_secret_access_key"]):
            raise RuntimeError("S3_ACCESS_KEY_ID i S3_SECRET_ACCESS_KEY muszą być ustawione razem")
        return settings

    def _s3_client(self):
        try:
            import boto3
            from botocore.config import Config
        except ImportError as exc:
            raise RuntimeError("Backend S3 wymaga pakietu boto3") from exc

        settings = self._s3_settings()
        addressing_style = "path" if os.getenv("S3_FORCE_PATH_STYLE", "0") == "1" else "auto"
        arguments = {
            "endpoint_url": settings["endpoint_url"],
            "region_name": settings["region_name"],
            "config": Config(signature_version="s3v4", s3={"addressing_style": addressing_style}),
        }
        if settings["aws_access_key_id"]:
            arguments.update(
                aws_access_key_id=settings["aws_access_key_id"],
                aws_secret_access_key=settings["aws_secret_access_key"],
                aws_session_token=settings["aws_session_token"],
            )
        return boto3.client("s3", **arguments)

    def put(self, key: str, content: bytes, content_type: str = "application/octet-stream") -> None:
        normalized = _safe_key(key)
        if self.backend == "local":
            path = self._local_path(normalized)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
            return

        settings = self._s3_settings()
        arguments = {
            "Bucket": settings["bucket"],
            "Key": normalized,
            "Body": content,
            "ContentType": content_type,
        }
        encryption = os.getenv("S3_SERVER_SIDE_ENCRYPTION", "").strip()
        if encryption:
            arguments["ServerSideEncryption"] = encryption
        self._s3_client().put_object(**arguments)

    def get(self, key: str) -> bytes:
        normalized = _safe_key(key)
        if self.backend == "local":
            path = self._local_path(normalized)
            if not path.is_file():
                raise ObjectNotFoundError(normalized)
            return path.read_bytes()

        settings = self._s3_settings()
        try:
            result = self._s3_client().get_object(Bucket=settings["bucket"], Key=normalized)
            return result["Body"].read()
        except Exception as exc:
            response = getattr(exc, "response", {})
            code = str(response.get("Error", {}).get("Code", ""))
            if code in {"404", "NoSuchKey", "NotFound"}:
                raise ObjectNotFoundError(normalized) from exc
            raise

    def delete(self, key: str) -> None:
        normalized = _safe_key(key)
        if self.backend == "local":
            self._local_path(normalized).unlink(missing_ok=True)
            return
        settings = self._s3_settings()
        self._s3_client().delete_object(Bucket=settings["bucket"], Key=normalized)


def private_download_response(content: bytes, filename: str, content_type: str | None = None) -> Response:
    media_type = content_type or mimetypes.guess_type(filename)[0] or "application/octet-stream"
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": _content_disposition(filename),
            "Cache-Control": "private, no-store",
            "Content-Length": str(len(content)),
        },
    )


def object_or_404(storage: ObjectStorage, key: str, detail: str = "Plik nie istnieje") -> bytes:
    try:
        return storage.get(key)
    except ObjectNotFoundError as exc:
        raise HTTPException(status_code=404, detail=detail) from exc
