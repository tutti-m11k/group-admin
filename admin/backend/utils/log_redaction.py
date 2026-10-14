"""Usuwa tokeny dostępu z publicznych linków (umowy, zaproszenia) przed zapisem do logów."""

import logging
import re

_TOKEN_PATH = re.compile(r"(/public/(?:documents|invitations)/)[^/?\s]+")


def redact_path(path: str) -> str:
    return _TOKEN_PATH.sub(r"\1***", path)


class AccessLogTokenFilter(logging.Filter):
    """uvicorn.access loguje args = (client, method, full_path, http_version, status)."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.args, tuple) and len(record.args) >= 3 and isinstance(record.args[2], str):
            args = list(record.args)
            args[2] = redact_path(args[2])
            record.args = tuple(args)
        return True


def install_access_log_filter() -> None:
    logging.getLogger("uvicorn.access").addFilter(AccessLogTokenFilter())
