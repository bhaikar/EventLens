# Two-device architecture

Part 7 is self-contained. The second machine's specifications are unknown. Verify its RAM, CPU, GPU, VRAM, drivers, storage and private connectivity before choosing any acceleration or model. Part 8.2 can run [synthetic discovery](ai-provider-integration.md) on the same laptop through local code or the private FastAPI bridge.

| Current Windows laptop | Second device after explicit approval |
| --- | --- |
| Next.js, Express, MongoDB, private SeaweedFS, Redis and one Node worker | Independent compute service for approved inference and image workloads |
| Organiser and guest experiences, consent, private galleries, synthetic fixtures | Detection, embeddings and similarity experiments with approved inputs |
| API contracts, optional FastAPI foundation, mock integration, downloads and deployment configuration as milestones allow | Supported GPU acceleration, large-scale processing and heavy benchmarks |

```mermaid
flowchart LR
  subgraph Laptop
    UI[Next.js] --> API[Express]
    API --> DB[(MongoDB)]
    API --> Store[(Private SeaweedFS)]
    API --> Queue[Redis and BullMQ]
    Queue --> Worker[Node worker]
    Worker --> Mock[Local mock provider]
    Worker --> DB
    Worker -. future .-> Adapter[Remote provider adapter]
  end
  subgraph Second_device
    Compute[Future FastAPI service]
  end
  Adapter -. authenticated private HTTPS .-> Compute
```

## Current example

Mira accepts the demo notice. Express records a request in MongoDB and queues its opaque key. The discovery consumer checks permission and the [mock provider](../backend/src/providers/MockDiscoveryProvider.ts) selects six predefined scenes. The portal receives only authorised images. No second device, network model call, real photograph or biometric input is involved.

## Proposed server-only settings

The [Part 8.1 contract](ai-service-contract.md) defines the active local settings. The table below describes a possible later remote deployment only.

| Future variable | Proposed meaning |
| --- | --- |
| AI_PROVIDER | Default mock. Require explicit selection of an approved remote adapter. |
| AI_INFERENCE_ENABLED | Default false. Require explicit enablement and independent permission checks. |
| AI_SERVICE_URL | Allowlisted private HTTPS origin configured by the operator. No user-supplied endpoints. |
| AI_SERVICE_AUTH_TOKEN | Dedicated rotating service credential supplied through private runtime configuration. Never commit or expose it to the browser. |
| AI_REQUEST_TIMEOUT_MS | Bounded per-request deadline, initially 5000 ms for submitting a job or reading status. |

## Future communication contract

1. Express remains responsible for identity, ownership, consent and release of results. Require a separately reviewed purpose and permission. Synthetic consent cannot authorise real inference.
2. The Node worker selects a provider through the existing interface. The remote adapter alone would know the service URL and authentication method. Use a restricted LAN or private tunnel, verified TLS and a firewall allowing only the caller. Never publish MongoDB, Redis or storage to the other device.
3. Check authenticated readiness before submitting work. Separate process liveness from readiness to accept the selected workload. Send a versioned job contract with an opaque idempotency key and only the approved input. Do not forward cookies, invitation tokens, storage credentials or broad bucket access.
4. Return an opaque job reference and poll status with deadlines. Allow at most two retries with exponential delay and jitter for transient failures. Reuse the idempotency key after timeouts. Reject invalid input or denied access without automatic retries.
5. When the device is offline, show unavailable or retryable status for remote work. Keep the rest of EventLens operational. Never silently substitute mock matches for real results or run inference on the laptop.
6. Recheck consent and event scope before publishing. Cancel on withdrawal and request remote result deletion. Ignore stale responses. Agree on retention, deletion acknowledgement and audit requirements before sending any real data.

**Exercise** Disconnect the second computer and complete the local guest demo. Explain why the API can still approve a synthetic preview and which checks would be required before adding a remote provider.
