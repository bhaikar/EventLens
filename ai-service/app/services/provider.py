from typing import Protocol

from ..schemas.discovery import DiscoveryRequest, DiscoveryResponse


class DiscoveryProvider(Protocol):
    async def validate(self, data: DiscoveryRequest) -> DiscoveryResponse: ...


class MockProvider:
    async def validate(self, data: DiscoveryRequest) -> DiscoveryResponse:
        return DiscoveryResponse(**data.model_dump())
