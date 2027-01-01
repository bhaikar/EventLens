# Part 2 · Express API

Read the [project rules](../AGENTS.md) and [API guide](../docs/backend.md). Use Node 24 and npm here. Run `npm ci`, then `npm run check`. Host development uses `npm run dev` and a private .env based on [.env.example](.env.example). Docker uses the settings in [Compose](../docker-compose.yml). Keep the lockfile aligned and credentials out of image layers. Update this guide with backend workflow changes.

## Part 3 · Accounts

Run npm run setup to create an ignored .env without overwriting it. Run npm run check and npm run test:integration with Docker available. See [authentication](../docs/authentication.md).

## Part 4 · Events

Run npm run check and npm run test:integration. PUBLIC_APP_URL sets the invitation origin. Keep qr and pngjs on the server and jsQR in tests.

## Part 5 · Private photos

setup.mjs generates ignored local storage credentials and preserves existing session settings. Keep the Docker build allowlist restrictive. Run check and test:integration with Node 24.

## Part 6 · Background processing

The API and worker share one build. Run setup to add missing Redis settings without replacing storage or session credentials. Run both check and test:integration after queue changes.

## Part 7 · Guest portal

Run setup then demo:enable only for a local synthetic guest fixture. The API and worker share the opt-in flag. Preserve all other settings and secrets.

## Part 7 · Laptop settings

Follow [resource management](../docs/resource-management.md). Keep the setup template conservative, preserve existing environment values on upgrade and never share credentials. Limit local checks to one at a time. Keep mock discovery independent of any second machine.

## Part 8.1

The AI client is opt-in only. Keep it outside startup and the Part 7 workflow. Run npm run check.

## Part 8.2

Keep local_mock as default. Select fastapi_mock explicitly on API and worker. Run check and tests/python.smoke.mjs using the provider guide.

### Part 8.2 verification

Recheck session and live invitation before restoring missing jobs. The native worker smoke test uses real HTTP and stubbed persistence. Run backend check and both smoke modes.

## Part 9.1

Protect GET /api/v1/guest-photos/:matchId/download through the portal router. Keep storage and external providers out of delivery. Run guestDownload.test.mjs and the disposable guest suite.

## Part 9.2

Install pinned fflate via npm ci. Keep ZIP streaming sequential. The independent extraction test uses Python 3.12 on Windows. Run npm run check.

## Part 9.3

DOWNLOAD_HISTORY_RETENTION_DAYS configures temporary synthetic transfer rows. Run check then the isolated guest integration suite.

## Part 10.1

CI uses the locked Node 24 package, static checks, all tests and production compilation. Keep the backend Dockerfile reusable for API and worker entrypoints and both contexts free of private data.
