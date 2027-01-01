# EventLens pipeline architecture

[CI command reference and exercises](continuous-integration.md) · [GitHub Actions workflow](../.github/workflows/ci.yml)

```mermaid
flowchart TD
  Push[Push, pull request or manual run] --> Prepare[Prepare and validate templates and Compose]
  Prepare --> Front[Frontend install, check, build and browser]
  Prepare --> Back[Backend install, fixtures, types and tests]
  Prepare --> Py[Python install, contracts and audits]
  Back --> Smoke[Live and offline mock]
  Smoke --> DB[Auth, events, guests and photos]
  DB --> Build[Compile backend]
  Front --> Images[Build and check isolated containers]
  Py --> Images
  Build --> Images
  Images --> Gate[Always evaluate all job results]
  Prepare -. Failure or cancellation .-> Gate
```

## Eight stages

| Stage | Implementation |
| --- | --- |
| 1. Environment | Ubuntu 24.04 hosted runner, credential-free checkout, Node 24, Python 3.12 where used. Verify configuration and both Compose profiles. |
| 2. Dependencies | npm ci in each package job. Temporary venv in Python and backend jobs. |
| 3. Static validation | Lockfile declarations, tracked path checks, templates, syntax and strict tsc --noEmit. No standalone lint script existed. |
| 4. Application tests | Node test runner with TAP counters, pytest with FastAPI TestClient. No live database. |
| 5. Integration | Mock smoke, then auth, events, guest downloads, photo and queue tests. |
| 6. Production builds | Frontend builds after its own checks. Backend compiles after integration. The demo page gets a headless browser smoke check. |
| 7. Container verification | Build one shared Node image and one Python image. Start all six services with health gates and verify the database endpoint. |
| 8. Reports | Per-job JSON artifacts retained seven days. The final quality check evaluates all prerequisite results even after failures. |

A runner is a machine executing a job. Steps in the same job share its workspace. YAML names jobs, steps and dependencies. Anchors such as &checkout and aliases such as *checkout reuse fixed definitions. A needs edge waits for success. The three application jobs have separate runners and can overlap. This avoids making the web build wait for MongoDB. Local checks run sequentially. Failures stop dependent steps. The quality job uses always() so a skipped required job cannot turn the overall gate green.

## What the tests exercise

- Frontend tests cover browser storage, calendar dates, filtering and connectivity using local fixtures. The browser smoke verifies rendered HTML on the root demo. It does not exercise a full guest session.
- Backend unit tests cover Express routes, sessions, worker transitions, API contracts, simulated downloads, ZIP integrity and activity updates. The independent ZIP reader uses Python's standard library.
- The Python suite checks authentication, validation, configuration and deterministic synthetic results without images. The smoke suite generates a random token, waits for readiness and compares both mock providers. It stops Uvicorn before checking offline retry. Persistence is stubbed only in this smoke test.
- Auth and event suites use disposable MongoDB. Guest integration adds Redis for the worker and checks invitations, consent, actual transfer aggregation, TTL index definitions and immediate expiry exclusion. It does not wait for a production TTL sweep. Photo integration adds SeaweedFS, crash recovery, retries, stalled jobs and isolated parallel-worker coverage. No benchmark flag is enabled.

```mermaid
sequenceDiagram
  participant R as Runner
  participant D as Disposable Docker services
  participant A as Test API
  R->>D: Start on random loopback ports
  R->>A: Supply generated test configuration
  A->>D: Wait for connectivity and use synthetic data
  R->>A: Check access, transfers and recovery
  A-->>R: TAP result
  R->>D: Stop only test-owned resources
  R->>R: Retain sanitised counts and duration
```

## Isolation and failure policy

Each integration file runs in a fresh process with a 15-minute deadline. Existing tests use bounded service connections, random local ports and test-only credentials. Teardown uses their own container IDs. A random label allows a fallback cleanup if a test exits early. The separate Compose check copies only build inputs and setup templates into a new temporary directory. It generates disposable env files, uses random project and image names and an ephemeral backend port. The project's own health checks gate startup. Cleanup removes only that test project's volumes and test tags. Never point CI at an existing Compose project.

Each job has a timeout. Obsolete runs on the same ref or PR cancel automatically. No deployment credentials are required. Actions use reviewed commit SHAs, contents read permission and checkout without persisted Git credentials. Pull requests run under pull_request. No pull request title, branch name or untrusted expression is inserted into a shell script. The quality summary reads JSON through an environment variable. Restrict branch merges to reviewed passing commits through repository policy if desired. This workflow does not change branch protection.

## Caches, reports and releases

A cache speeds up a later job. An artifact records a result for humans. Cache npm download content by OS, Node major and lockfile hash. setup-python caches pip downloads by runner, Python version and both requirements files. The Next cache includes a source hash and falls back to the same lockfile. Buildx local layers are keyed by OS, runtimes, Dockerfiles and dependency inputs. Docker validates source changes against layer inputs. The CI build context contains no personal env files. The cache excludes databases, uploads, sessions, node_modules, the Python venv and temporary generated settings. Cache misses must still build correctly.

The only uploaded artifacts are JSON stage summaries. A quality gate is a condition required for a green result, such as the guest suite completing or every service becoming healthy. Dependency advisories are visible but nonblocking. Scanner failures block. Team members inspect diagnostics, reproduce locally and push a correction for a new run.

Continuous integration tests proposed changes. Continuous delivery would prepare a reviewed release that a person can approve for deployment. Continuous deployment would automatically release successful changes. EventLens stops at verification. Future delivery needs a separate decision on protected environments, signed immutable releases, rollback, credentials, storage and privacy. No image is published here.
