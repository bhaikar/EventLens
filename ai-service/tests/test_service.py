import asyncio
import secrets
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.main import app

PATH = "/api/v1/discovery/validate"
DATA = {"requestId": "demo-request-1", "eventId": "demo-event-1", "fixtureId": "demo-fixture-1"}


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    token = secrets.token_hex(32)
    monkeypatch.setenv("AI_SERVICE_AUTH_TOKEN", token)
    monkeypatch.setenv("AI_PROVIDER", "mock")
    monkeypatch.setenv("AI_INFERENCE_ENABLED", "false")
    monkeypatch.setenv("AI_MAX_REQUEST_BYTES", "128")
    monkeypatch.setenv("AI_REQUEST_TIMEOUT_MS", "100")
    with TestClient(app) as session:
        session.headers["Authorization"] = f"Bearer {token}"
        yield session


def test_probes(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/ready").json() == {"status": "ready"}
    assert client.get("/version").json() == {
        "service": "eventlens-ai", "version": "0.1.0", "provider": "mock"
    }


def test_missing_configuration(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AI_SERVICE_AUTH_TOKEN", raising=False)
    with TestClient(app) as session:
        assert session.get("/health").status_code == 200
        assert session.get("/ready").status_code == 503
        assert session.post(PATH, json=DATA).status_code == 503


def test_deterministic(client: TestClient) -> None:
    for _ in range(2):
        response = client.post(PATH, json=DATA)
        assert response.status_code == 200
        assert response.json() == {**DATA, "status": "validated", "provider": "mock"}


def test_authentication(client: TestClient) -> None:
    del client.headers["authorization"]
    assert client.post(PATH, json=DATA).status_code == 401
    response = client.post(PATH, json=DATA, headers={"Authorization": "Bearer invalid"})
    assert response.status_code == 401
    assert response.json() == {"error": "unauthorized"}


@pytest.mark.parametrize("data", [{}, {**DATA, "photo": "x"}, {**DATA, "eventId": "unknown"},
                                  {**DATA, "requestId": 42}, {**DATA, "fixtureId": "unknown"}])
def test_invalid(client: TestClient, data: dict[str, object]) -> None:
    response = client.post(PATH, json=data)
    assert response.status_code == 422
    assert response.json() == {"error": "invalid_fixture"}


def test_limits(client: TestClient) -> None:
    assert client.post(PATH, content=b"x").status_code == 415
    headers = {"Content-Type": "application/json"}
    assert client.post(PATH, content=iter([b"x" * 80] * 2), headers=headers).status_code == 413


def test_timeout(client: TestClient) -> None:
    class Slow:
        async def validate(self, data: object) -> None:
            await asyncio.sleep(1)

    app.state.provider = Slow()
    assert client.post(PATH, json=DATA).status_code == 504

@pytest.mark.parametrize("key,value", [("AI_PROVIDER", "unknown"), ("AI_INFERENCE_ENABLED", "true"),
                                        ("AI_MAX_REQUEST_BYTES", "0"), ("AI_REQUEST_TIMEOUT_MS", "0")])
def test_configuration(monkeypatch: pytest.MonkeyPatch, key: str, value: str) -> None:
    monkeypatch.setenv("AI_SERVICE_AUTH_TOKEN", secrets.token_hex(32))
    monkeypatch.setenv(key, value)
    with TestClient(app) as session:
        assert session.get("/ready").status_code == 503


def test_private_error(client: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    class Broken:
        async def validate(self, data: object) -> None:
            raise RuntimeError("private detail")

    app.state.provider = Broken()
    response = client.post(PATH, json=DATA)
    assert response.status_code == 500
    assert response.json() == {"error": "internal_error"}
    assert client.headers["authorization"] not in caplog.text
    assert "private detail" not in caplog.text

SIMULATE = "/api/v1/discovery/simulate"
SAMPLE = {
    "requestId": "demo-aaaa0000-bbbb-4000-8888-000000000000",
    "eventId": "demo-event-1", "fixtureId": "demo-leo", "schemaVersion": "1",
}


@pytest.fixture
def simulator(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("AI_MAX_REQUEST_BYTES", "1024")
    monkeypatch.setenv("AI_PROVIDER", "fastapi_mock")
    monkeypatch.setenv("AI_REQUEST_TIMEOUT_MS", "100")
    monkeypatch.setenv("AI_INFERENCE_ENABLED", "false")
    token = secrets.token_hex(32)
    monkeypatch.setenv("AI_SERVICE_AUTH_TOKEN", token)
    with TestClient(app) as session:
        session.headers["Authorization"] = f"Bearer {token}"
        yield session


@pytest.mark.parametrize("profile,expected", [
    ("mira", ["dawn", "ember", "mint", "violet", "azure", "ochre"]),
    ("leo", ["mint", "azure", "dawn"]), ("noor", []),
])
def test_simulate(simulator: TestClient, profile: str, expected: list[str]) -> None:
    payload = {**SAMPLE, "fixtureId": "demo-" + profile}
    for _ in range(2):
        response = simulator.post(SIMULATE, json=payload)
        assert response.status_code == 200
        assert response.json() == {**payload, "matchedFixtureIds": expected,
                                   "provider": "fastapi_mock", "status": "completed"}


@pytest.mark.parametrize("change", [
    {"fixtureId": "other"}, {"eventId": "private"}, {"schemaVersion": 1},
    {"requestId": "secret"}, {"photo": "x"}, {"simulateFailure": True},
])
def test_contract(simulator: TestClient, change: dict[str, object]) -> None:
    assert simulator.post(SIMULATE, json={**SAMPLE, **change}).status_code == 422


def test_simulation_auth(simulator: TestClient) -> None:
    assert simulator.post(SIMULATE, json={"large": "x" * 1100}).status_code == 413
    del simulator.headers["authorization"]
    assert simulator.post(SIMULATE, json=SAMPLE).status_code == 401
    simulator.headers["authorization"] = "Bearer invalid"
    assert simulator.post(SIMULATE, json=SAMPLE).status_code == 401


@pytest.mark.parametrize("delay,status", [(0, 500), (1, 504)])
def test_simulation_failure(simulator: TestClient, delay: int, status: int) -> None:
    class Fault:
        async def simulate(self, data: object) -> None:
            await asyncio.sleep(delay)
            raise RuntimeError("test only")

    app.state.provider = Fault()
    assert simulator.post(SIMULATE, json=SAMPLE).status_code == status
