from enum import StrEnum
from typing import Literal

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
