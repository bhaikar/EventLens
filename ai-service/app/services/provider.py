from typing import Protocol

from ..schemas.discovery import DiscoveryRequest, DiscoveryResponse, SimulationRequest, SimulationResponse


class DiscoveryProvider(Protocol):
    async def validate(self, data: DiscoveryRequest) -> DiscoveryResponse: ...
    async def simulate(self, data: SimulationRequest) -> SimulationResponse: ...


class MockProvider:
    async def validate(self, data: DiscoveryRequest) -> DiscoveryResponse:
        return DiscoveryResponse(**data.model_dump())

    async def simulate(self, data: SimulationRequest) -> SimulationResponse:
        scenes = {
            "demo-mira": ["dawn", "ember", "mint", "violet", "azure", "ochre"],
            "demo-leo": ["mint", "azure", "dawn"],
            "demo-noor": [],
        }
        return SimulationResponse.model_validate({
            **data.model_dump(), "matchedFixtureIds": scenes[data.fixtureId]
        })
