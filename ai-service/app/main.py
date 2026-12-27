from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import RequestResponseEndpoint
from starlette.responses import Response
from starlette.exceptions import HTTPException

from .config import load_settings
from .routes import discovery, health
from .schemas.discovery import ErrorResponse
from .services.provider import MockProvider


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.settings = load_settings()
    app.state.provider = MockProvider() if app.state.settings else None
    try:
        yield
    finally:
        app.state.provider = None
        app.state.settings = None


app = FastAPI(version="0.1.0", lifespan=lifespan, openapi_url=None)
app.include_router(health.router)
app.include_router(discovery.router)


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
    code = {404: "not_found", 405: "method_not_allowed"}.get(exc.status_code, exc.detail)
    return JSONResponse(ErrorResponse(error=code).model_dump(), status_code=exc.status_code)


@app.middleware("http")
async def safe_response(request: Request, call_next: RequestResponseEndpoint) -> Response:
    # Never log request headers, payloads, or exception details.
    try:
        response = await call_next(request)
    except Exception:
        response = JSONResponse(ErrorResponse(error="internal_error").model_dump(), 500)
    response.headers["Cache-Control"] = "no-store"
    return response
