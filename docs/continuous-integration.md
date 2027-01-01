# Continuous integration for EventLens

Continuous integration (CI) checks a proposed code change on a fresh computer called a runner. A pull request reviewer can inspect the result for the exact commit. The same checks run on pushes and manual workflow runs. Nothing deploys or publishes an image. See [the graph](pipeline-architecture.md) and [workflow](../.github/workflows/ci.yml).

## First use

Choose Node 24 and Python 3.12. On Windows check `Get-Command node.exe -All` if Node 26 appears first. Use the [run guide](../run.md) to select 24. The root package contains scripts only. Each existing npm package retains its own v3 lockfile. Use a clean checkout for CI. Install once for routine local checks and repeat after dependency changes.

```powershell
node -v
npm.cmd ci --prefix frontend --no-audit --no-fund
npm.cmd ci --prefix backend --no-audit --no-fund
py -3.12 -m venv ai-service/.venv
ai-service\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r ai-service/requirements-dev.txt
npm.cmd run ci:quick
```

On Linux use npm instead of npm.cmd, python3.12 instead of py -3.12 and ai-service/.venv/bin/python. The backend ZIP tests also invoke the system Python 3.12 launcher on Windows or python3 on Linux. No personal environment file or application service is required. CI uses npm ci to reject drift and pip check for installed Python requirements. Python direct requirements are pinned. Transitive Python versions can change.

## Choose a command

Append `-- --plan` to any command to preview stages without starting them. Run one command at a time. The laptop should normally use quick. Local commands reuse installed packages.

| npm run | What it checks |
| --- | --- |
| ci:config | Node major, required template keys, lock declarations, tracked private paths and automation syntax |
| ci:quick | Configuration, both strict type checks, both Node suites and Python tests |
| ci:frontend | Configuration, frontend types, tests and production build |
| ci:backend | Configuration, backend types, tests and production build |
| ci:python | Configuration, venv version, pip check and FastAPI contract tests |
| ci:smoke | Temporary Uvicorn on 127.0.0.1 port 18082, then the offline retry case |
| ci:integration | All four disposable Docker suites, sequentially |
| ci:compose | Base and optional ai profile configuration in a temporary copy, Compose CLI only |
| ci:docker | Compose checks, Buildx builds and isolated service health checks |
| ci:browser | Headless Chrome or Edge checks the built Next root on port 13001. Set CHROME_BIN to a local Chromium headless shell executable if full Chrome times out |
| ci:audit | npm lockfile audits and pip-audit on the installed venv inventory |
| ci:fixtures | Eight safe negative checks. Requires Compose CLI, installed TypeScript and Python |
| ci:example-failure | Deliberately returns 1 using a disposable unit test |
| ci:hosted | Backend runner sequence including smoke and all Docker suites |
| ci:full | Quick, mock smoke, integration, builds, browser, Docker and audits |

Full requires a provisioned computer with Git, Docker Engine, Compose v2, Buildx, Chromium and registry access. The photo suite includes intentional two-worker and worker-crash tests. Reserve it for hosted runners or the approved second computer. Neither level enables PHOTO_BENCH or AI inference. Keep the laptop at one worker. The fixture suite is an additional hosted self-check. Run it separately when changing the automation.

## Reading results

Each invocation writes ci-reports/MODE.json. Look for status, durationMs, freeMiB, passed, failed and skipped. Memory is a host snapshot before the stage. A failed stage stops its dependent local stages and marks them skipped. Missing infrastructure, scanner errors, timeouts and required skipped tests fail the run. Cancellation returns a failure exit. The audit mode attempts all scanners even if one fails. The hosted quality job rejects a missing or unsuccessful prerequisite.

Audits are advisory for known findings. An existing vulnerability needs review of the affected version, reachability and available fixes before changing a lockfile. Missing scan results are blocking because they leave no evidence. npm counts affected packages by severity. Python counts distinct advisory IDs per package, including packaging tools in the venv. These numbers have different units. Scanner packages are installed temporarily outside the app. Never run a force fix. Inspect individual reports locally and propose reviewed updates separately.

Only bounded diagnostic codes, test numbers, package advisory identifiers, counters and stage metadata are retained. Raw stdout and stderr are not uploaded. For a failure, identify the stage, then reproduce it in a clean checkout with the original command, such as `npm --prefix backend run typecheck`, `npm --prefix frontend test` or `node --test backend/tests/guest.integration.mjs`. Keep local logs private. Use `actionlint .github/workflows/ci.yml` for offline workflow checks.

### Troubleshooting

- **Docker unavailable.** Check docker info and docker compose version. Quick works offline after installation. Full must fail if the engine cannot start.
- **Readiness failed.** Check the venv, free loopback ports and container health. The temporary services have deadlines. Never redirect tests to a personal database.
- **Build refused.** Use a clean frontend checkout without local Next environment files. Preserve existing credentials.
- **Interrupted.** Ctrl+C stops the active child tree. Test after-hooks and unique labels handle container cleanup. A power loss or hard kill can bypass cleanup. Inspect only the affected test resources and preserve developer volumes.
- **Scanner unavailable.** Check registry access and Python package availability. A scanner outage is different from zero findings.

## Three exercises

1. Run `npm run ci:quick -- --plan`, then `npm run ci:quick`. Compare durations in ci-reports/quick.json. Find the API checks that use in-memory persistence.
2. Run `npm run ci:example-failure`. Immediately inspect `$LASTEXITCODE` in PowerShell or `echo $?` in Bash. Expect 1. Open ci-reports/example.json and find the failed test number. The fixture is automatically removed.
3. Open the YAML and follow needs from prepare through quality. Predict what happens if the guest suite fails. The frontend may finish, containers will skip and quality will fail. Compare this with a scanner that successfully reports an advisory.
