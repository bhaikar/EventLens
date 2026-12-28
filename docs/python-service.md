# Run the optional Python service on Windows

The normal [EventLens startup](../run.md) needs no Python. See [Part 8.2 provider switching](ai-provider-integration.md) for worker integration. If port 8000 is occupied, use 18082 consistently in host startup, URLs and probes. Start in the repository root in PowerShell with Python 3.12 and Node 24. The virtual environment keeps packages separate from other Python projects.

## First setup

```powershell
py -3.12 -m venv ai-service/.venv
$python = ".\ai-service\.venv\Scripts\python.exe"
& $python -m pip install --only-binary=:all: -r ai-service/requirements-dev.txt
& $python -m pip check
Push-Location ai-service
.\.venv\Scripts\python.exe -m pytest -q
Pop-Location
```

Use the interpreter directly to avoid PowerShell activation policy issues. For optional activation use `.\ai-service\.venv\Scripts\Activate.ps1` and later `deactivate`. The image installs only requirements.txt. Development adds pytest and HTTPX2 for FastAPI TestClient.

## Start on the host

Run these lines in the root each session. The token stays in the current process environment and its children. The example file documents variable names. It is not loaded automatically.

```powershell
$python = ".\ai-service\.venv\Scripts\python.exe"
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
$env:AI_SERVICE_AUTH_TOKEN = [BitConverter]::ToString($bytes).Replace("-", "")
[Array]::Clear($bytes, 0, $bytes.Length)
$env:AI_SERVICE_URL = "http://127.0.0.1:8000"
$server = Start-Process -FilePath $python -ArgumentList "-m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8000 --no-access-log --no-proxy-headers" -WindowStyle Hidden -PassThru
```

After startup, use the same shell for these checks. The second call requires valid configuration. The last command uses the real backend module without starting Express or Docker.

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-RestMethod http://127.0.0.1:8000/ready
Invoke-RestMethod http://127.0.0.1:8000/version
node --input-type=module -e "import { createAiClient } from './backend/src/services/ai.service.ts'; console.log(await createAiClient().validate({requestId:'demo-request-1',eventId:'demo-event-1',fixtureId:'demo-fixture-1'}))"
```

Install backend dependencies with `npm.cmd --prefix backend ci` first if missing. Expect `ok: true` and `status: 'validated'`. Stop only this server and clear the shell token.

```powershell
if (!$server.HasExited) { Stop-Process -Id $server.Id }
Remove-Item Env:AI_SERVICE_AUTH_TOKEN
```

## Optional Compose alternative

Use Docker Desktop only with adequate free memory. Follow [first-time project setup](../run.md) for the existing Compose env files. Generate the same shell variable using the random-byte block above, skipping the host server. Run sequentially.

```powershell
docker compose config --quiet
docker compose --profile ai config --quiet
docker compose --profile ai up -d --build --wait ai-service
docker compose --profile ai ps ai-service
docker compose --profile ai exec ai-service python -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8000/ready',timeout=2).read())"
docker compose --profile ai stop ai-service
Remove-Item Env:AI_SERVICE_AUTH_TOKEN
```

The target starts independently. Compose exposes no Python host port. Use the in-container probe above. The backend receives the internal URL and the same token when created from that shell. Existing containers keep their old environment until recreated. Do not print resolved configuration or inspect environment dumps. Keep all volumes.

## Troubleshooting

- Connection refused on the host usually means startup failed or the service is stopped. Check `Get-NetTCPConnection -LocalPort 8000`. Never terminate an unrelated process.
- Health passes and readiness fails when configuration is invalid. Check [bounds](ai-service-contract.md), regenerate the secret and restart. A 401 means the two processes need the same token.
- For a timeout, check memory and readiness before increasing a deadline. Stop the optional service first under pressure. A missing Docker engine does not block host tests.
- If the client returns configuration, check Node 24, the exact allowed origin, mock mode and shell scope. Never paste a credential into a command, screenshot or issue.
