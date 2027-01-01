# EventLens checkpoint guide

Read [AGENTS.md](AGENTS.md) for the standing workflow, [README.md](README.md) for setup and [docs/CODEX.md](docs/CODEX.md) for each part's acceptance criteria.

## Part 1 · Local dashboard

- The verified baseline is a browser-only organiser dashboard. Authentication and photo processing are future work.
- The [docs guide](docs/agent.md) covers milestone instructions. The [frontend guide](frontend/agent.md) maps the application and tests.
- For example, creating Lantern Night at Willow Hall validates the form, writes the event list to localStorage and updates the dashboard. After refresh, searching for Willow Hall finds the saved card.

## Part 1 · Workflow checkpoint

Added standing Git and documentation rules and a guide for every project folder. No application changes. The previous Part 1 verification passed TypeScript, all five tests, the production build and Chromium checks at 390 and 1440 pixels. Verified eight guides and 25 relative links. Initialized Git on main for the extracted baseline.

## Part 1 · GitHub checkpoint

Configured origin for the public [EventLens repository](https://github.com/bhaikar/EventLens). Pushed the Part 1 baseline and verified that GitHub main matched local commit e3c5064. Local main now tracks origin/main. Only this guide changed, so the application checks above still apply.

## Part 2 · Local backend and database foundation

The [Express API](backend/agent.md) exposes liveness, MongoDB ping and version endpoints. The dashboard polls only the two health endpoints. Saving Lantern Night still writes only to browser storage. See the [architecture](docs/architecture.md) and [runbook](docs/development.md) for both start modes.

Both strict checks and production builds passed, with seven frontend and six backend tests. Both Compose configurations validated. The default stack passed live HTTP and browser checks. During a MongoDB stop, database health returned 503 and liveness stayed at 200. The API recovered and the temporary marker survived restart. Only that marker was removed. Allow extra time for the initial MongoDB shell health probe on this machine.

Chromium checks at 390 and 1440 pixels passed. A separate blocked-request check verified offline editing. The optional host database override, a hosted SRV connection and physical phones were not exercised end to end.

Part 2 was kept local pending the combined checkpoint.

## Part 3 · Organiser accounts

See [authentication](docs/authentication.md) and [security](docs/security.md). Registration stores a normalised email and Argon2id hash. Login rotates a MongoDB-backed session. The dashboard and profile check it with Express. The demo remains separate. Use [the runbook](docs/development.md) for setup.

Both builds passed, with seven frontend tests, seven backend tests and ten isolated Docker integration tests. Browser checks at 390 and 1440 pixels passed for accounts, service retry and the local demo. The integration suite covered session expiry and MongoDB outage recovery. Production TLS, physical devices and other browser engines remain unverified.

## Parts 1–3 · Git checkpoint

Commit `9fdb92c` covers the Part 1 baseline, Part 2 infrastructure and Part 3 organiser accounts.

Reviewed the source, tests, configuration, generated festival artwork, documentation and npm lockfiles. Extended .gitignore for credential files, private media, database backups and browser session artifacts. Only placeholder env examples belong in Git.

Node 24 passed both type checks and production builds, seven frontend tests, seven backend tests and ten isolated MongoDB integration tests. Both Compose configurations validated. The API and MongoDB health endpoints returned 200 and anonymous account access returned 401. The existing eventlens_mongo_data volume stayed mounted. This checkpoint introduced no application changes. The previous browser results above still apply.

## GitHub workflow checkpoint

Push each reviewed checkpoint by default and verify the intended remote branch against local HEAD. The combined checkpoint matched the previously tested tree, and GitHub main was at its parent before the push. Only project instructions changed in this follow-up. Wait for explicit instructions before Part 4.

## Maintaining this guide

Update this file at every checkpoint. Record what changed, what passed, what remains unverified and where to stop. Keep affected folder guides current. Follow the Git rules in [AGENTS.md](AGENTS.md) and any explicit instructions for the current part.

## Part 4 · Event management and QR generation

- Implemented owner-scoped MongoDB events, search, statistics, calendar filters and lifecycle actions. The dashboard, reusable editor, management page, private QR download and public metadata view are separate from the demo.
- Guest access starts off. Link rotation, disabling, expiry, archiving and deletion deny old invitations. PUBLIC_APP_URL defaults to the frontend origin. See [the walkthrough](docs/event-management.md), [ownership](docs/event-ownership.md) and [QR guide](docs/qr-generation.md).
- Both package checks and builds passed. Seven frontend tests, seven backend tests and eighteen integration tests passed, including isolation in both directions, restart, outage recovery and PNG decoding. Compose configuration, rebuilt services and both health endpoints passed.
- Chromium at 1440 × 960 and 390 × 844 covered login, form, filters, management, anonymous preview, revocation, PNG download, profile navigation, logout and demo. Removed temporary browser fixtures. Preserved the existing volume.
- Loopback invitations were tested on the development host. Physical phone scanning, external hosting and other browsers remain unverified. Stop here until the user requests Part 5.

## Part 5 · Private photo storage and bulk uploads

- Added pinned SeaweedFS with a private photos network, photo_data and generated local credentials. Preserved MongoDB's volume. Only Express handles storage credentials and keys.
- Added Photo metadata, upload reservations, byte quotas, streaming multipart, checksum deduplication, Sharp derivatives, private media routes and retryable cleanup. See [photo management](docs/photo-management.md) and [storage](docs/object-storage.md).
- The organiser gallery uses bounded requests and reports transfer and processing separately. Guest invitations remain metadata-only. See [upload benchmarks](docs/bulk-uploads.md) and [processing](docs/image-processing.md).
- Passed both package checks and production builds, 7 frontend and 7 backend tests, 29 integration tests plus the optional 160-image benchmark. Verified outage recovery, restarts, anonymous and cross-owner denials, byte preservation, deletion and cleanup. Compose validated and all three services were healthy.
- Chromium verified desktop and mobile layouts, selection, drop, duplicate reporting, sorting, filtering, refresh, preview navigation, original download, single and bulk deletion. Removed fictional fixtures. No external storage providers, real event photos, physical devices or production loads tested.
- Stop before Part 6. Redis, BullMQ and background processing require the next explicit request.

## Part 6 · Asynchronous private photo processing

- Added authenticated private Redis with queue_data, BullMQ producers and an independent Node worker. MongoDB remains authoritative for accounts, sessions and pending work. Preserve mongo_data and photo_data.
- Uploads return 202 after the original and durable processing state are saved. Versioned claims, retry limits, reconciliation and deletion checks protect repeated or interrupted jobs. The gallery polls scoped status until idle.
- Verified both builds, 7 frontend and 7 backend tests, 40 integration tests plus the optional benchmark, five healthy services, two worker replicas and owner-only desktop and mobile Chromium workflows. See [the report](docs/part-6-report.md) and [benchmark](docs/performance-benchmarks.md).
- One API owns cleanup. Physical devices, multiple API replicas and production capacity remain unverified. Stop here until Part 7 is explicitly requested.

## Part 7 · Guest portal, participation and simulated galleries

- Implemented event-scoped guest cookies, expiring embedded consent and discovery records, private synthetic WebPs, revocation, deletion and organiser aggregates. The existing worker runs a separate opt-in demo queue. No additional package dependencies.
- Use [guest setup](docs/guest-portal.md) for a fictional festival. Keep the production gate closed. Mock assignments never include uploaded originals or private photos.
- Verified both production builds, 7 frontend and 7 backend tests, 47 integration tests plus the optional 368-image regression benchmark, five healthy services, access revocation and Chromium at 1440, 390 and 360 pixels. See [the report](docs/part-7-report.md).
- Physical devices, external providers and production deployment remain untested. Stop before Part 8. No AI, camera or biometrics were added.

## Part 7 · Two-device development checkpoint

Updated the ignored laptop settings and setup example to one photo worker slot, one queue-wide slot and two uploads. Added resource and distributed architecture guides for future milestones. Node 24 validated settings and 14 unit tests passed sequentially. Compose configuration passed. Docker was stopped under memory pressure, so live limits, service health and integration flows were not rechecked. No application code or data changes. Stop before Part 8.

## Part 7 · Account handover

Added [restart instructions and a copy-ready prompt](HANDOVER.md) plus a [technical map](docs/technical-handover.md). Documentation-only checkpoint with local link and diff checks. Live service checks remain outstanding after tuning. Await explicit Part 8 instructions.

## Part 7 · Windows run guide

Added [run.md](run.md) for daily startup, sequential setup, the guest demo and safe shutdown. Verified Node 24 selection, npm script lookup and Compose configuration. No live startup or application changes in this documentation checkpoint. Part 8 remains pending.

## Part 8.1

Optional FastAPI validator and isolated Node client added. Python 16, backend 10 and frontend 7 tests passed, both builds passed, live loopback and offline checks passed. Compose validated with and without ai. Docker runtime and database integration pending because Docker Desktop was offline. Stop before Part 8.2.

## Part 8.2

Optional worker FastAPI mock, synthetic v1 contract, correlated client, guarded attempts, guest retry and cancellation messages. Frontend 7, backend 22 and Python 28 tests passed and both builds passed. Native Node to Uvicorn verified all profiles and offline failure. Compose validated both modes. Docker runtime, database integrations and browser checks pending. Stop here.

### Part 8.2 verification

Rechecked invitation validity and eligibility before dispatch and recovery. Fixed stale handover branch commands. Frontend 7, backend 24 and Python 28 tests passed, both builds passed and both Compose profiles validated. Live worker to FastAPI and offline retry passed with stubbed persistence. Docker runtime, real queue/database integration and browser checks remain pending. Stop after Part 8.2.

## Part 9.1

Added individual synthetic guest downloads and independent limits. Frontend 7, backend 35, Python 28 tests and both builds passed. Browser card and viewer downloads verified at 1440, 390 and 360 with in-memory records. Docker-backed verification remains pending. Stop before 9.2.

## Part 9.2

Added bounded ZIP streaming and guest selection. Frontend 7, backend 49 and Python 28 tests passed, both builds and Compose configurations passed. Chromium verified extracted downloads at 1440, 390 and 360 using in-memory records. Real database integration pending because Docker was unavailable. Historical Part 9.2 checkpoint.

## Part 9.3

Use the history and analytics guides. Recheck isolated guest flows when changing tracking. Stop before Part 10.1.

The guest gallery supports temporary history, filtering, repeats, single removal and clearing. Event owners can change individual and ZIP permissions and review retained UTC day totals. Existing events default to both enabled. DOWNLOAD_HISTORY_RETENTION_DAYS defaults to 7. No dependency or volume changes.

Verified with Node 24. Both TypeScript checks and production builds passed. Frontend 7, backend 59 and Python 28 passed. Disposable Docker authentication, event and guest tests passed 27/27. The cancellation test releases the cancelled job before waiting for a second job on the single worker. MongoDB 8 removed an expired test row and preserved a live row with an accelerated TTL monitor. Both Compose configurations validated.

Headless Chromium used the production Next build, a local test API, disposable MongoDB and Redis, and local_mock. The workflow covered discovery, WebP and ZIP contents, ZIP repeat, entry removal, owner totals, disabling and enabling both formats and clearing history. Gallery and management layouts fit 1440, 390 and 360 CSS pixels. The workflow spanned viewport sizes. Native phones and a live FastAPI run were not tested. Keep inference off. Stop before Part 10.1.

Three targeted photo tests passed for private originals, gallery isolation and deletion recovery. The remaining photo suite, multi-worker run and benchmarks were not run. Existing Compose services were left running on their previous images. Rebuild the API as described in run.md.

## Part 10.1 · Continuous integration and build automation

Added read-only GitHub Actions verification, cross-platform Node scripts, ephemeral test cleanup labels, Docker context exclusions, isolated mock and Compose checks, dependency reports and two learning guides. Run npm run ci:quick on the laptop and inspect npm run ci:full -- --plan for hosted coverage.

Local Node 24 checks passed with frontend 7, backend 59 and Python 28 tests. Both production builds, actionlint 1.7.12, default and ai Compose configuration, eight negative fixtures, intentional failure exit 1, live and offline FastAPI checks and the headless Chromium root smoke passed. The full Chrome probe initially timed out. Chromium headless shell passed with an explicit page deadline. npm audits returned zero findings. Python reported six distinct advisories for the local venv's pip 25.0.1. No upgrades made.

Docker Engine was unavailable locally. Integration correctly exited 1 and skipped remaining test files. Check the hosted workflow for the pushed commit before relying on photo, queue, database or image verification. No deployment. Stop before Part 10.2.
