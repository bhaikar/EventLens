# Development guide

## Part 10.1 · Continuous integration

Use [the CI runbook](continuous-integration.md) to install clean dependencies and run `npm run ci:quick` or preview full verification. Read [the dependency graph](pipeline-architecture.md) before modifying jobs.

Follow the [laptop profile](resource-management.md). Build changed images sequentially with docker compose build backend followed by docker compose build worker before startup.

Use Node.js 24, npm and Docker Compose v2 with a running Docker engine. The commands below use PowerShell from the project root unless specified otherwise. Use fictional event details only.

## Standard setup

```powershell
node -v
npm -v
docker compose version
npm --prefix frontend ci
npm --prefix backend ci
npm --prefix backend run setup
docker compose config --quiet
docker compose build backend
docker compose build worker
docker compose up -d --scale worker=1 --wait
docker compose ps
npm --prefix frontend run dev
```

Open [registration](http://127.0.0.1:3000/register), [sign-in](http://127.0.0.1:3000/login) or the [local demo](http://127.0.0.1:3000/). The last command keeps the terminal busy. In this mode Docker builds and runs Express, MongoDB, SeaweedFS, Redis and a separate worker. The backend install on your computer lets you run its tests. Setup preserves existing env values and adds missing storage settings. It also creates backend/.env.seaweed and backend/.env.redis. See [storage commands](object-storage.md). Never print its contents. If upgrading an existing file without SESSION_SECRET, append a generated value locally from the root with this command. If the key exists, preserve it and update any remaining settings using [the example](../backend/.env.example). Set NODE_ENV=development for local HTTP.

```powershell
node -e "const f=require('node:fs'),p='backend/.env';if(!/^SESSION_SECRET=/m.test(f.readFileSync(p,'utf8'))) f.appendFileSync(p,'\\nSESSION_SECRET='+require('node:crypto').randomBytes(48).toString('hex')+'\\n')"
```

Use [the security guide](security.md) for production requirements.

## Check the API and run tests

In another terminal at the root, run the following.

```powershell
curl.exe -i http://127.0.0.1:5000/api/health
curl.exe -i http://127.0.0.1:5000/api/health/db
curl.exe -i http://127.0.0.1:5000/api/v1
npm --prefix backend run check
npm --prefix frontend run check
npm --prefix backend run test:integration
docker compose logs --tail 30 backend
```

The integration suites run disposable mongo:8.0 containers on random loopback ports. Authentication tests use temporary memory. Event tests use the container's writable layer to restart MongoDB and the API with the same data. Both pause and remove only their own containers. Neither suite mounts your application volume. Each check runs type checking, tests and a production build. For tests alone, use `npm --prefix backend test` and `npm --prefix frontend test`. To use the built frontend, stop the development server with Ctrl+C, then run `npm --prefix frontend start`.

## Try a database outage

```powershell
docker compose stop mongo
curl.exe -i http://127.0.0.1:5000/api/health/db
curl.exe -i http://127.0.0.1:5000/api/health
docker compose up -d --wait mongo
curl.exe -i http://127.0.0.1:5000/api/health/db
```

Expect a 503 followed by a 200 while MongoDB is stopped. After recovery the ping should return 200. Allow a few seconds for reconnection. Reload the dashboard or wait for the next 15-second status check. Try the [volume exercise](database.md) to verify that data survives a restart.

## Stop and restart

Press Ctrl+C in the frontend terminal. From the root run `docker compose stop`. This keeps containers and volumes in place. To start again, use the following.

```powershell
docker compose up -d --wait
npm --prefix frontend run dev
```

To restart already running containers, use `docker compose restart`. After code changes, rebuild both images sequentially as above. To apply images or settings, use `docker compose up -d --scale worker=1 --wait`. Avoid volume deletion commands.

## Run Express on the host instead

Use this mode to work on the API with automatic restarts. Stop the standard Compose services first. Start just MongoDB with the explicit development override. This publishes the database on loopback only. If you already have a local MongoDB instance on port 27017, skip the Docker startup command and use your own local connection.

```powershell
docker compose stop
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --wait mongo
npm --prefix backend run setup
npm --prefix backend run dev
```

In a separate terminal run `npm --prefix frontend run dev`. To test the production backend locally, stop its dev process with Ctrl+C, run `npm --prefix backend run build`, then `npm --prefix backend start`. Press Ctrl+C to stop host processes. To return to the private Docker configuration, run these commands from the root.

```powershell
docker compose -f docker-compose.yml -f docker-compose.local.yml stop mongo
docker compose up -d --scale worker=1 --wait
```

## Change addresses

- For a local Node process edit `backend/.env`. For Compose, set `$env:PORT = "5100"` before starting the stack to change the published API port. The internal port stays 5000. Use `Remove-Item Env:PORT` afterward so other programs in that terminal use their own defaults.
- If changing the API address, copy [frontend/.env.example](../frontend/.env.example) to `frontend/.env.local` if the file does not exist. Set `NEXT_PUBLIC_API_URL=http://127.0.0.1:5100` and restart Next.js. Never put secrets here.
- If the browser origin changes, update `FRONTEND_URL` in backend/.env before `docker compose up -d --wait`. Use the same browser hostname and port when checking saved demo events. The browser gives localhost and 127.0.0.1 separate storage.

If only the database indicator fails, check `docker compose ps` and the backend logs. If both fail, check the API address, frontend origin and Docker engine first. See [backend configuration](backend.md).

## Guest links

The default PUBLIC_APP_URL follows FRONTEND_URL. For local development keep both at http://127.0.0.1:3000. After changing a backend env setting, run `docker compose up -d --scale worker=1 --wait` and generate a new PNG. Use [the QR exercise](qr-generation.md) to verify revocation. Do not paste actual guest URLs into bug reports.

## Part 5 · Private photos

Use the standard Compose setup for the gallery. Host-only Express cannot resolve the internal storage and Redis hostnames. It needs a separately reachable private test endpoint to serve photos. Keep storage ports private. The photo integration suite starts its own disposable SeaweedFS and Redis containers alongside MongoDB. See [worker commands](background-workers.md). Follow the [inspection guide](object-storage.md).

## Part 7 · Optional local fixture

After setup run npm --prefix backend run demo:enable and recreate services with docker compose up -d --scale worker=1 --wait. Use the authenticated Create demo event button. See the [guest runbook](guest-portal.md).
