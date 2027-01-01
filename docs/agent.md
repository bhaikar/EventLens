# Milestone documentation

[CODEX.md](CODEX.md) defines one outcome per part. Keep the current baseline and future prompts distinct. Check each changed milestone against the [README](../README.md) and the [standing workflow](../AGENTS.md).

Follow the standing GitHub workflow for every checkpoint. The earlier local-only exceptions for Parts 2 and 3 have been removed.

## Part 2 · Backend and database foundation

The [architecture](architecture.md), [API](backend.md), [database](database.md) and [development](development.md) guides cover health and accounts. Keep commands aligned with Compose and npm scripts.

## Part 1 · Workflow checkpoint

Part 1 covers creating an event, refreshing, editing its date and confirming deletion. Later prompts are awaiting user instructions. Update this guide whenever the milestones or acceptance criteria change.

## Part 3 · Accounts

[Authentication](authentication.md) and [security](security.md) cover sessions and access checks. Part 3 ends before event ownership, persistent events or QR generation. Keep env examples free of secrets.

## Part 4 · Events

See [event management](event-management.md), [ownership](event-ownership.md) and [guest QR](qr-generation.md). Keep public fields and private API contracts aligned with the tests. Stop before Part 5.

## Part 5 · Private photos

Keep [object storage](object-storage.md), [photo management](photo-management.md), [uploads](bulk-uploads.md) and [processing](image-processing.md) aligned with the implementation. Stop before Part 6.

## Part 6 · Background processing

Keep [Redis](redis.md), [BullMQ](bullmq.md), [workers](background-workers.md), [workflow](asynchronous-processing.md), [recovery](failure-recovery.md) and [measurements](performance-benchmarks.md) aligned with code. Separate historical figures from current runs.

Review [Part 6 verification](part-6-report.md) alongside the benchmark when reporting results.

## Part 7 · Guest portal

Maintain [portal setup](guest-portal.md), [sessions](guest-sessions.md), [consent](consent-management.md), [mock discovery](photo-discovery.md), [authorisation](guest-authorisation.md) and [retention](privacy-and-retention.md). Distinguish the fictional demo from future purposes.

Keep the [Part 7 report](part-7-report.md) consistent with the guest test results.

Keep the [technical handover](technical-handover.md) and [account handover](../HANDOVER.md) aligned with verified checkpoints, device constraints and the current stopping point. Exclude secrets and machine-specific credentials.

## Part 7 · Development resources

Maintain [resource management](resource-management.md) and [distributed architecture](distributed-architecture.md) across milestones. Keep historical measurements labelled and proposed remote settings distinct from implemented configuration.

## Part 8.1

Keep python-service.md, fastapi-foundation.md and ai-service-contract.md aligned with client settings and the optional ai profile. Verify links and commands.

## Part 8.2

Maintain ai-provider-integration.md, mock-discovery-workflow.md, service-communication.md and ai-failure-handling.md together with the two implementations.

### Part 8.2 verification

Document the pre-dispatch checks and distinguish worker HTTP smoke tests from Docker-backed integration tests.

## Part 9.1

Maintain guest-downloads.md alongside guest-authorisation.md. Distinguish byte integrity in browser tests from real MongoDB and Redis verification.

## Part 9.2

Keep bulk-downloads.md aligned with the route, caps, timeout and browser checks. Separate HTTP substitutes from real database verification.

## Part 9.3

Keep download-history.md and download-analytics.md consistent with guest permissions, TTL, recovery and the owner report.

## Part 10.1

Maintain continuous-integration.md and pipeline-architecture.md with current script names, gate policy, runtime requirements and isolated test limitations.
