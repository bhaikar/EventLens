from enum import StrEnum
from typing import Literal

from pydantic import Field

from pydantic import BaseModel, ConfigDict


class DiscoveryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    requestId: Literal["demo-request-1", "demo-request-2"]
    eventId: Literal["demo-event-1"]
    fixtureId: Literal["demo-fixture-1", "demo-fixture-2"]


class ProcessingStatus(StrEnum):
    VALIDATED = "validated"


class DiscoveryResponse(DiscoveryRequest):
    provider: Literal["mock"] = "mock"
    status: ProcessingStatus = ProcessingStatus.VALIDATED


class ErrorResponse(BaseModel):
    error: str


class SimulationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    requestId: str = Field(pattern=r"^demo-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$")
    eventId: Literal["demo-event-1"]
    fixtureId: Literal["demo-mira", "demo-leo", "demo-noor"]
    schemaVersion: Literal["1"]


class SimulationResponse(SimulationRequest):
    provider: Literal["fastapi_mock"] = "fastapi_mock"
    status: Literal["completed"] = "completed"
    matchedFixtureIds: list[Literal["dawn", "ember", "mint", "violet", "azure", "ochre"]]
