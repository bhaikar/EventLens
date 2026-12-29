# Worker to FastAPI communication

The worker turns a fictional profile and a random discovery UUID into the following JSON. The event label always refers to the same fictional catalog. It never identifies a MongoDB event. The UUID links observations across attempts without sending guest identity.

```json
{"requestId":"demo-aaaa0000-bbbb-4000-8888-000000000000","eventId":"demo-event-1","fixtureId":"demo-leo","schemaVersion":"1"}
```

`POST /api/v1/discovery/simulate` takes one Bearer header with a shared 64-hex-character service secret and an uncompressed JSON body. Credentials authenticate the service only. FastAPI checks the secret using constant-time comparison and limits the streamed body before Pydantic checks allowed values. The other permitted fixture IDs are `demo-mira` and `demo-noor`. No production fault controls exist.

```json
{"requestId":"demo-aaaa0000-bbbb-4000-8888-000000000000","eventId":"demo-event-1","fixtureId":"demo-leo","schemaVersion":"1","provider":"fastapi_mock","status":"completed","matchedFixtureIds":["mint","azure","dawn"]}
```

TypeScript checks the caller at build time. Zod checks network values at runtime. It rejects unexpected fields, the wrong version, changed identifiers and any deviation from the exact ordered scene list. The worker validates again before generating random gallery handles. Provider duration is measured by Node so the response stays deterministic.

The [original validation API](ai-service-contract.md) still supports its smaller fixture vocabulary. GET /health reports process liveness and GET /ready checks configuration and provider initialization. Neither grants access. Redirects are disabled. Use only loopback or the private bridge. The Python container has no storage or database network. Keep service tokens out of logs, Git and the frontend.

**Exercise** Run `node backend/tests/python.smoke.mjs` with the [native settings](ai-provider-integration.md). Explain why the demo event label cannot serve as proof of guest access.

The native smoke command also runs the discovery worker with database methods replaced in memory. It checks the staged match write with Python running and the retry state with Python stopped. Redis delivery and real MongoDB writes require the separate Docker tests.
