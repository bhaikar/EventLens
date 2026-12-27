from fastapi import APIRouter, HTTPException, Request

router = APIRouter()


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/ready")
async def ready(request: Request) -> dict[str, str]:
    if request.app.state.provider is None:
        raise HTTPException(503, "service_unavailable")
    return {"status": "ready"}


@router.get("/version")
async def version(request: Request) -> dict[str, str]:
    return {"service": "eventlens-ai", "version": request.app.version, "provider": "mock"}
