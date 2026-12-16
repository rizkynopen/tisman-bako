"""Format respons seragam: {ok, data, message?} / {ok:false, message}."""

from __future__ import annotations

from typing import Any


class ApiError(Exception):
    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def ok(data: Any = None, meta: dict | None = None, message: str | None = None) -> dict:
    body: dict[str, Any] = {"ok": True, "data": data}
    if meta is not None:
        body["meta"] = meta
    if message is not None:
        body["message"] = message
    return body
