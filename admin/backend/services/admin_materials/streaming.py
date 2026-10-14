# services/admin_materials/streaming.py
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, Optional
import mimetypes
import unicodedata
from urllib.parse import quote

from fastapi import HTTPException, Request
from fastapi.responses import StreamingResponse, Response

CHUNK = 1024 * 1024  # 1 MiB

def _parse_range(range_header: str, file_size: int) -> Optional[tuple[int, int]]:
    # Obsługa: bytes=start-end | bytes=start- | bytes=-suffix
    if not range_header or not range_header.startswith("bytes="):
        return None
    try:
        rng = range_header.split("=", 1)[1].strip()
        if "," in rng:
            # multi-range nie wspieramy (złożone boundary/Content-Type)
            return None
        start_s, end_s = (rng.split("-") + [""])[:2]
        if start_s == "" and end_s == "":
            return None
        if start_s == "":
            # ostatnie N bajtów
            length = int(end_s)
            if length <= 0:
                return None
            start = max(0, file_size - length)
            end = file_size - 1
        else:
            start = int(start_s)
            end = int(end_s) if end_s else file_size - 1
        if start < 0 or end < start or end >= file_size:
            return None
        return (start, end)
    except Exception:
        return None

def _build_content_disposition(filename: str) -> str:
    """Return Content-Disposition value with ASCII fallback and UTF-8 variant."""
    normalized = unicodedata.normalize("NFKD", filename)
    ascii_name = normalized.encode("ascii", "ignore").decode("ascii").strip()
    if not ascii_name:
        suffix = Path(filename).suffix
        ascii_name = f"download{suffix}" if suffix else "download"
    # Avoid double quotes in the fallback to keep header well-formed
    ascii_name = ascii_name.replace("\"", "'")
    utf8_filename = quote(filename)
    return f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{utf8_filename}"


def stream_file_response(request: Request, path: Path, as_attachment: bool) -> Response:
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Plik nie istnieje")

    stat = path.stat()
    file_size = stat.st_size
    mime = mimetypes.guess_type(str(path))[0] or "application/octet-stream"
    last_modified = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc)
    etag = f'W/"{file_size}-{int(stat.st_mtime)}"'

    range_header = request.headers.get("range") or request.headers.get("Range")
    byte_range = _parse_range(range_header, file_size)

    def _iter_file(start: int, end: int) -> Iterator[bytes]:
        with path.open("rb") as f:
            f.seek(start)
            remaining = end - start + 1
            while remaining > 0:
                chunk = f.read(min(CHUNK, remaining))
                if not chunk:
                    break
                remaining -= len(chunk)
                yield chunk

    headers = {
        "Accept-Ranges": "bytes",
        "ETag": etag,
        "Last-Modified": last_modified.strftime("%a, %d %b %Y %H:%M:%S GMT"),
        "Cache-Control": "private, max-age=0, must-revalidate",
        # UWAGA: nie ustawiamy tu CORS – robi to CORSMiddleware
    }
    if as_attachment:
        headers["Content-Disposition"] = _build_content_disposition(path.name)

    if byte_range:
        start, end = byte_range
        content_length = end - start + 1
        headers["Content-Range"] = f"bytes {start}-{end}/{file_size}"
        return StreamingResponse(
            _iter_file(start, end),
            status_code=206,
            media_type=mime,
            headers=headers | {"Content-Length": str(content_length)},
        )
    else:
        # pełny plik (200)
        return StreamingResponse(
            _iter_file(0, file_size - 1),
            status_code=200,
            media_type=mime,
            headers=headers | {"Content-Length": str(file_size)},
        )
