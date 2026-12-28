# Part 8.2 · Choose a synthetic provider

A provider is a replaceable implementation of the same operation. The worker passes a versioned request into `start` and gets a list of poster IDs. `available` checks readiness. Giving the worker a provider as an argument is dependency injection. Tests can substitute a slow provider without adding public failure switches.

[LocalMockDiscoveryProvider and FastApiMockDiscoveryProvider](../backend/src/providers/MockDiscoveryProvider.ts) use one [Node contract](../backend/src/providers/simulation.ts). Express pins the selected name when it saves the request. The worker must agree. Earlier records marked `mock` retain local semantics. Switching modes affects new requests. Finish active requests before switching.

## Local default

Use PowerShell from the repository root. Follow [first setup](../run.md) and [enable the local demonstration](guest-portal.md) first. Keep Docker Desktop running only when memory permits. Build changed Node images sequentially.

```powershell
$env:AI_PROVIDER = "local_mock"
$env:AI_INFERENCE_ENABLED = "false"
Remove-Item Env:AI_SERVICE_AUTH_TOKEN -ErrorAction SilentlyContinue
docker compose build backend
docker compose build worker
docker compose up -d --wait --scale worker=1
npm.cmd --prefix frontend run dev
```

The Python profile stays off. Stop the foreground frontend with Ctrl+C. Use `docker compose stop` to pause the normal stack and preserve volumes.

## Native Windows FastAPI

Install Python requirements and run the [host startup block](python-service.md#start-on-the-host) in PowerShell, starting from a fresh shell. Set the following values in the same shell. The existing process token is used automatically. If 8000 is busy, use 18082 for both Uvicorn and AI_SERVICE_URL below.

```powershell
$env:AI_PROVIDER = "fastapi_mock"
$env:AI_INFERENCE_ENABLED = "false"
$env:AI_SERVICE_URL = "http://127.0.0.1:8000"
$env:AI_REQUEST_TIMEOUT_MS = "2000"
node backend/tests/python.smoke.mjs
if (!$server.HasExited) { Stop-Process -Id $server.Id }
node backend/tests/python.smoke.mjs --offline
Remove-Item Env:AI_SERVICE_AUTH_TOKEN
```

These commands test the actual worker adapter independently of MongoDB. For a native stack with separately configured private infrastructure, both Node processes need the same provider selection and the worker needs the same token as Python. The default Compose stack keeps Redis and storage private. Use the Docker instructions for a full guest run. A container's loopback points to itself.

## Docker FastAPI

With the normal Node images built, generate a fresh token in the same shell using the random-byte lines from [host startup](python-service.md#start-on-the-host). Skip the host server. Leave the token out of command arguments, source and browser configuration.

```powershell
$env:AI_PROVIDER = "fastapi_mock"
$env:AI_INFERENCE_ENABLED = "false"
$env:AI_REQUEST_TIMEOUT_MS = "2000"
docker compose --profile ai config --quiet
docker compose --profile ai up -d --build --wait ai-service
docker compose --profile ai up -d --wait --scale worker=1 backend worker
docker compose --profile ai ps
docker compose exec worker node --input-type=module -e "import {selectProvider} from './dist/providers/MockDiscoveryProvider.js'; console.log(await selectProvider().available())"
npm.cmd --prefix frontend run dev
```

Compose injects `http://ai-service:8000` over the private ai bridge. No host port, shared data volume or storage credentials reach Python. Its limits remain 0.5 CPU and 192 MiB. To return to local mode, stop the frontend and run the following.

```powershell
docker compose --profile ai stop ai-service
$env:AI_PROVIDER = "local_mock"
Remove-Item Env:AI_SERVICE_AUTH_TOKEN -ErrorAction SilentlyContinue
docker compose up -d --wait --scale worker=1 backend worker
```

For future evaluation, compare a separately approved provider on controlled data for correctness, false matches, privacy, consent, deletion and latency under failure. This exercise measures contract parity only. No inference or remote deployment is enabled.
