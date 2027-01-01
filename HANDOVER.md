# EventLens AI · Start here

**Current checkpoint is Part 10.1 on part-10-1-continuous-integration.** [Choose local or FastAPI mock discovery](docs/ai-provider-integration.md). The local mock remains the default. Stop here pending a new brief. The Part 7 snapshot below is historical.

## Part 10.1 · Continuous integration

Read [local CI](docs/continuous-integration.md) and [the pipeline](docs/pipeline-architecture.md). Check the Actions run for the latest pushed SHA before relying on hosted results. Use npm run ci:quick locally. Full Docker integration needs a larger machine. Do not deploy. Stop before Part 10.2.

## Part 9.3 verification

The guest gallery supports temporary history, filtering, repeats, single removal and clearing. Event owners can change individual and ZIP permissions and review retained UTC day totals. Existing events default to both enabled. DOWNLOAD_HISTORY_RETENTION_DAYS defaults to 7. No dependency or volume changes.

Verified with Node 24. Both TypeScript checks and production builds passed. Frontend 7, backend 59 and Python 28 passed. Disposable Docker authentication, event and guest tests passed 27/27. The cancellation test releases the cancelled job before waiting for a second job on the single worker. MongoDB 8 removed an expired test row and preserved a live row with an accelerated TTL monitor. Both Compose configurations validated.

Headless Chromium used the production Next build, a local test API, disposable MongoDB and Redis, and local_mock. The workflow covered discovery, WebP and ZIP contents, ZIP repeat, entry removal, owner totals, disabling and enabling both formats and clearing history. Gallery and management layouts fit 1440, 390 and 360 CSS pixels. The workflow spanned viewport sizes. Native phones and a live FastAPI run were not tested. Keep inference off. Part 9.3 verification snapshot.

Three targeted photo tests passed for private originals, gallery isolation and deletion recovery. The remaining photo suite, multi-worker run and benchmarks were not run. Existing Compose services were left running on their previous images. Rebuild the API as described in run.md.

## Copy into the new Codex account

```text
Continue EventLens AI in the existing workspace D:\PROJECT\WED\event photo discovery.
Repository https://github.com/bhaikar/EventLens.git
Handover branch part-10-1-continuous-integration

Read docs/download-history.md, docs/download-analytics.md, HANDOVER.md, AGENTS.md, agent.md, README.md, docs/CODEX.md,
docs/resource-management.md and docs/distributed-architecture.md.
Follow the project reading list and applicable folder agent.md files before editing.
Inspect Git status, branch, recent history and available RAM. Preserve local work,
ignored credentials and all Docker volumes. Do not print secrets. Summarise
the current state and anything unverified. Wait for my next milestone request.
Do not start a new milestone, run heavy checks or start services just for this handover.
```

## Recover the correct checkout

On this Windows machine, **open the existing folder**. Changing the assistant account does not require a fresh clone, a Git identity change or new app credentials. First inspect the working tree. If it differs, investigate before switching or pulling. Never reset or clean someone else's changes.

```powershell
git status --short --branch
git log -4 --oneline
git branch -vv
git rev-parse HEAD
git ls-remote origin refs/heads/part-10-1-continuous-integration
Get-CimInstance Win32_OperatingSystem | Format-Table FreePhysicalMemory,TotalVisibleMemorySize
node -v
```

Only for a new location with no checkout, clone the handover branch explicitly into an unused directory.

```powershell
git clone --branch part-10-1-continuous-integration https://github.com/bhaikar/EventLens.git EventLens
```

A clone contains source and guides. Local environment files, installed packages, screenshots, browser state and database or object-storage volumes stay on the original device. GitHub access may need separate authentication. Never paste credentials into chat.

## Part 9.2 verification

[Guest ZIP downloads](docs/bulk-downloads.md) use fflate 0.8.4. Install backend dependencies after pulling. 84 tests and both builds passed. Chromium checked actual downloaded ZIPs and individual WebPs at 1440, 390 and 360 with in-memory records. Docker-backed regression remains pending. Historical Part 9.2 verification.

## Part 9.1 verification

[Individual guest demo downloads](docs/guest-downloads.md) work from the card and viewer. All 70 unit and HTTP tests and both production builds passed. Chromium downloaded and compared real WebPs at 1440, 390 and 360 using in-memory records. Docker-backed regression remains unconfirmed. Keep Parts 8.3–8.7 postponed and follow the current milestone above.

## Part 8.2 verification

Both builds, 59 automated tests and both Compose configurations passed. The real worker reached native FastAPI and requested a retry with Python offline using stubbed persistence. Docker engine, database-backed integration and browser verification are pending. See [service communication](docs/service-communication.md).

## Historical verification

| Commit | Evidence |
| --- | --- |
| [18dadde](https://github.com/bhaikar/EventLens/commit/18dadde9deb1b485a4072aeac4a73dc481acc5dd) | Part 7 implementation. Both builds, 7 frontend tests, 7 backend tests, 47 integration tests and one optional 368-image benchmark passed. Five services were healthy. Chromium emulation passed at 1440, 390 and 360 px. See [verification report](docs/part-7-report.md). |
| [fe54391](https://github.com/bhaikar/EventLens/commit/fe543917c48454a465707958482d845b3a23ac05) | Resource follow-up. Configuration validators, Compose validation and 14 sequential unit tests passed. Docker was stopped with little free RAM. Live limits, full builds and integration flows were not rechecked after tuning. |

The handover commit follows these checkpoints. Verify current HEAD against the remote branch. The last service health result is historical. No public deployment exists from these milestones.

## Where to continue

Read the [technical handover](docs/technical-handover.md) for the code map, startup, safe checks and open questions. The owner wants a brief plan, incremental implementation, beginner-friendly explanations with a concrete example, verified results and a hands-on exercise. Follow [standing workflow](AGENTS.md) for guide updates, checks, commits, pushes and remote verification. No GitHub Actions, deployment or force pushes.
