# Part 8.1 internal HTTP contract

See also [Part 8.2 simulation](service-communication.md) for the new protected POST endpoint. Responses use JSON and no-store. Probes need no authentication on the private network.

| Request | Success | Failure |
| --- | --- | --- |
| GET /health | 200, status ok | Connection failure if the process is down |
| GET /ready | 200, status ready after settings and provider initialization | 503 service_unavailable |
| GET /version | 200, service eventlens-ai, version 0.1.0, provider mock | No configuration details |
| POST /api/v1/discovery/validate | 200, deterministic validation only | See below |

Send one Authorization header using Bearer followed by the private service token and use Content-Type application/json. No compression, multipart, images, real IDs or extra fields. The complete request vocabulary allows suffixes 1 or 2 for requestId and fixtureId, and only 1 for eventId.

```json
{"requestId":"demo-request-1","eventId":"demo-event-1","fixtureId":"demo-fixture-1"}
```

```json
{"requestId":"demo-request-1","eventId":"demo-event-1","fixtureId":"demo-fixture-1","provider":"mock","status":"validated"}
```

Errors contain only a code such as `{"error":"invalid_fixture"}`. Expect 401 unauthorized, 413 body_too_large, 415 json_required, 422 invalid_fixture, 500 internal_error, 503 service_unavailable or 504 request_timeout. No values or headers are reflected. Node returns a discriminated result with `ok` and either `data` or a safe `error`. It does not follow redirects.

| Variable | Allowed values |
| --- | --- |
| AI_SERVICE_URL | Node only. Default http://127.0.0.1:8000, alternate http://127.0.0.1:18082 or http://ai-service:8000 inside Compose |
| AI_SERVICE_AUTH_TOKEN | 32 random bytes encoded as 64 hex characters. Required for readiness and protected calls. Rotate both processes together. |
| AI_PROVIDER | Python accepts mock or fastapi_mock. Node selection uses local_mock by default or fastapi_mock |
| AI_INFERENCE_ENABLED | false only |
| AI_REQUEST_TIMEOUT_MS | 100–10000, default 2000 |
| AI_MAX_REQUEST_BYTES | Python only, 128–4096, default 1024 including whitespace |

Use [local setup](python-service.md). Plain HTTP is confined to loopback or the internal bridge. No second-device traffic is supported. Keep access logs off and never forward guest tokens, cookies or user input.
