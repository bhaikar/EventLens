import asyncio
import secrets
from collections.abc import Awaitable, Callable

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ValidationError

from ..config import Settings
from ..schemas.discovery import DiscoveryRequest, DiscoveryResponse, SimulationRequest, SimulationResponse
from ..services.provider import DiscoveryProvider

router = APIRouter()


@router.post("/api/v1/discovery/validate")
async def validate(request: Request) -> DiscoveryResponse:
    return await process(request, DiscoveryRequest, lambda provider, data: provider.validate(data))


@router.post("/api/v1/discovery/simulate")
async def simulate(request: Request) -> SimulationResponse:
    return await process(request, SimulationRequest, lambda provider, data: provider.simulate(data))


async def process[T: BaseModel, R: BaseModel](
    request: Request, schema: type[T], run: Callable[[DiscoveryProvider, T], Awaitable[R]]
) -> R:
    settings: Settings | None = request.app.state.settings
    provider: DiscoveryProvider | None = request.app.state.provider
    if settings is None or provider is None:
        raise HTTPException(503, "service_unavailable")

    headers = request.headers
    credentials = headers.getlist("authorization")
    expected = "Bearer " + settings.token.get_secret_value()
    if len(credentials) != 1 or not secrets.compare_digest(
        credentials[0].encode(), expected.encode()
    ):
        raise HTTPException(401, "unauthorized")

    media = headers.get("content-type", "").split(";")[0].strip().lower()
    if media != "application/json" or "content-encoding" in headers:
        raise HTTPException(415, "json_required")

    try:
        async with asyncio.timeout(settings.timeout_ms / 1000):
            body = bytearray()
            async for chunk in request.stream():
                if len(body) + len(chunk) > settings.max_bytes:
                    raise HTTPException(413, "body_too_large")
                body.extend(chunk)
            try:
                data = schema.model_validate_json(body)
            except ValidationError:
                raise HTTPException(422, "invalid_fixture") from None
            return await run(provider, data)
    except TimeoutError:
        raise HTTPException(504, "request_timeout") from None
