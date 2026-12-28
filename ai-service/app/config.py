import os
import re
from typing import Literal

from pydantic import BaseModel, Field, SecretStr, ValidationError, field_validator


class Settings(BaseModel):
    token: SecretStr
    provider: Literal["mock", "fastapi_mock"] = "mock"
    inference: Literal["false"] = "false"
    timeout_ms: int = Field(default=2000, ge=100, le=10000)
    max_bytes: int = Field(default=1024, ge=128, le=4096)

    @field_validator("token")
    @classmethod
    def validate_token(cls, value: SecretStr) -> SecretStr:
        if not re.fullmatch("[a-fA-F0-9]{64}", value.get_secret_value()):
            raise ValueError("Invalid service token")
        return value


def load_settings() -> Settings | None:
    try:
        return Settings.model_validate({
            "token": os.getenv("AI_SERVICE_AUTH_TOKEN", ""),
            "provider": os.getenv("AI_PROVIDER", "mock"),
            "inference": os.getenv("AI_INFERENCE_ENABLED", "false"),
            "timeout_ms": os.getenv("AI_REQUEST_TIMEOUT_MS", "2000"),
            "max_bytes": os.getenv("AI_MAX_REQUEST_BYTES", "1024"),
        })
    except ValidationError:
        # Validation errors can include the original environment values.
        return None
