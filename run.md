# Run EventLens AI locally on Windows

## Part 10.1 · Continuous integration

After dependency setup, run `npm.cmd run ci:quick` from the root. It starts no Docker services. Preview `npm.cmd run ci:full -- --plan` before choosing heavier checks. Use `npm.cmd run ci:smoke` to exercise the mock service with temporary credentials. See [setup, troubleshooting and exercises](docs/continuous-integration.md).

## Part 9.3 · Guest downloads

From the project root on an existing Windows installation with Docker Desktop running, check available RAM and run each command separately. Skip demo:enable if already enabled.

```powershell
npm.cmd --prefix backend run demo:enable
docker compose config --quiet
docker compose build backend
docker compose up -d --scale worker=1 --wait
npm.cmd --prefix frontend run dev
```

Use http://127.0.0.1:3000/dashboard to open a fictional demo, publish it and generate its invitation. Accept participation, select Leo, open the gallery and try both download formats. Check Download history, then refresh Guest downloads in event management. See [the exercise](docs/download-analytics.md). Optional DOWNLOAD_HISTORY_RETENTION_DAYS in backend/.env defaults to 7. Recreate the backend after changing it. Stop Next with Ctrl+C and use docker compose stop for this stack. Keep the volumes.

[Guest ZIP downloads](docs/bulk-downloads.md) use the existing API and frontend. Install backend dependencies with `npm.cmd --prefix backend ci` after pulling. With Docker available rebuild the backend as below. In a demo gallery choose **Select photos**, check posters, then **Download selected (ZIP)**. No extra service is needed.

[Individual guest demo downloads](docs/guest-downloads.md) use the existing API. Follow [demo setup](docs/guest-portal.md), open the gallery and choose Download on a card or in the viewer. Rebuild changed backend code with `docker compose build backend` then `docker compose up -d --wait backend` when Docker and RAM permit. No Python service is needed to download stored results.

[Choose local or FastAPI mock discovery](docs/ai-provider-integration.md). The local mock remains the default.

Use PowerShell in the project root. Docker Desktop runs the API, MongoDB, SeaweedFS, Redis and one worker. Next.js runs in your terminal. Part 7 works without a second computer or an AI model.

## Daily startup on this laptop

1. Check free memory in Task Manager. Close unused applications if needed. Open Docker Desktop and wait for its Linux engine to be ready.
2. Open PowerShell and run the following commands. If you are on a fresh checkout, follow [first-time setup](#first-time-setup) before starting services.

```powershell
Set-Location -LiteralPath 'D:\PROJECT\WED\event photo discovery'
node -v
npm.cmd -v
docker compose version
```

Use Node.js **24**. If another version appears, use [select Node 24](#select-node-24) below. Keep using the same terminal. Run each command separately and stop if one fails.

```powershell
docker compose config --quiet
docker compose up -d --scale worker=1 --wait
docker compose ps
npm.cmd --prefix frontend run dev
```

A successful configuration check is silent. Look for five healthy services named backend, mongo, storage, redis and worker. Leave PowerShell open while using the app. Compose already starts Express and the worker.

3. Open [Sign in](http://127.0.0.1:3000/login) or [Create an organiser account](http://127.0.0.1:3000/register). Use [Dashboard](http://127.0.0.1:3000/dashboard) for saved events. The [root page](http://127.0.0.1:3000/) is a separate browser-only demo. Use 127.0.0.1 consistently for cookies.

## Select Node 24

If Node 24 is installed alongside another version, this selects it for the current PowerShell window only. If it is missing, install Node.js 24 with npm and reopen PowerShell.

```powershell
$node24 = Get-Command node.exe -All | Where-Object {
    (& $_.Source --version) -like 'v24.*'
} | Microsoft.PowerShell.Utility\Select-Object -First 1
if (!$node24) { throw 'Install Node.js 24 and reopen PowerShell.' }
$env:Path = "$(Split-Path -Parent $node24.Source);$env:APPDATA\npm;$env:Path"
node -v
npm.cmd -v
```

## First-time setup

Use the folder containing docker-compose.yml, backend and frontend. On a new computer, substitute your checkout path for the laptop path above. Check Node and Docker first. Install dependencies once per package and build images one at a time.

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix backend ci
npm.cmd --prefix backend run setup
docker compose config --quiet
docker compose build backend
docker compose build worker
```

Continue with the daily startup commands beginning at `docker compose up`. Existing installations can skip dependency installation and builds on routine restarts. Rebuild both images sequentially after backend or worker code changes. After modifying environment settings, repeat the Compose up command to apply them.

Setup generates private local configuration. Preserve backend/.env, backend/.env.redis and backend/.env.seaweed. Never share their contents. A new clone does not contain the original laptop’s databases or images.

## Verify the app

In a second PowerShell window, open the project root and run the checks below. Expect running for the API and connected for MongoDB.

```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/health
Invoke-RestMethod http://127.0.0.1:5000/api/health/db
```

For a quick manual check, sign in, create a fictional draft event and refresh the dashboard. Express saves the draft in MongoDB, so it should still appear after refresh.

## Optional guest demo

If **Create demo event** is missing, run these commands once from the project root with Node 24 in development mode.

```powershell
npm.cmd --prefix backend run demo:enable
docker compose up -d --scale worker=1 --wait
```

Refresh the dashboard. Choose **Create demo event**, publish it, generate a guest link and click **Preview**. Select **Find My Photos**, accept demo participation and choose Mira. Expect six synthetic images. No camera or real guest photos are needed.

## Stop safely

In the frontend terminal press **Ctrl+C**. Then run the following from the project root.

```powershell
docker compose stop
```

This preserves the database, photo and queue volumes. Never delete volumes to troubleshoot startup.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Docker engine or named pipe unavailable | Start Docker Desktop, wait for the engine and retry the Compose command. |
| Missing environment file on a fresh install | Run the backend setup command. On an existing installation preserve the original credentials. |
| Port 3000 or 5000 already in use | Check for an existing EventLens instance. Stop a duplicate you own before restarting on the expected ports. |
| A service is unhealthy | Run `docker compose ps` and inspect `docker compose logs --tail 30 backend worker` locally. Keep logs private. |
| Photos or discovery remain queued | Check the worker status. If stopped, run `docker compose start worker`. |
| Laptop runs low on memory | Keep one worker and two uploads. Test with 5–10 synthetic images. Avoid parallel builds and heavy benchmarks. |

See [resource limits](docs/resource-management.md), [development checks](docs/development.md) and [guest portal setup](docs/guest-portal.md).
