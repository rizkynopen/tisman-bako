"""Entry point FastAPI — Tisman Bako."""

from __future__ import annotations

import logging
import threading
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import config
from .db import fetch_value, get_db, panaskan_pool
from .errors import ApiError, ok
from .routers import admin, akun, auth, public, transaksi

logger = logging.getLogger("tisman")
logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Pre-warm koneksi di latar belakang agar request pertama tetap cepat.
    threading.Thread(target=panaskan_pool, daemon=True).start()
    yield


app = FastAPI(title="Tisman Bako API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"ok": False, "message": exc.message},
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "ok": False,
            "message": "Data yang dikirim tidak lengkap atau tidak valid.",
        },
    )


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(request: Request, exc: StarletteHTTPException):
    pesan = exc.detail if isinstance(exc.detail, str) else "Terjadi kesalahan."
    if exc.status_code == 404:
        pesan = "Endpoint tidak ditemukan."
    return JSONResponse(status_code=exc.status_code, content={"ok": False, "message": pesan})


@app.exception_handler(Exception)
async def general_error_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"ok": False, "message": "Terjadi kesalahan pada server."},
    )


@app.get("/api/health")
def health(con=Depends(get_db)):
    try:
        fetch_value(con, "SELECT 1")
    except Exception as exc:  # noqa: BLE001
        raise ApiError(503, "Database tidak dapat dihubungi.") from exc
    return ok({"status": "ok"})


app.include_router(auth.router, prefix="/api")
app.include_router(public.router, prefix="/api")
app.include_router(akun.router, prefix="/api")
app.include_router(transaksi.router, prefix="/api")
app.include_router(admin.router, prefix="/api")

# Fallback penyimpanan lokal (mode pengembangan tanpa Supabase Storage).
config.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/api/uploads", StaticFiles(directory=config.UPLOAD_DIR), name="uploads")
