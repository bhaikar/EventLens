# Express API

Express maps HTTP methods and paths to functions. It also lets all routes share logging, browser access rules and error handling. Node 24 runs TypeScript source directly in development. The production build compiles it to JavaScript with strict TypeScript checks.

## Follow one request

1. [server.ts](../backend/src/server.ts) reads the environment, opens the HTTP listener and starts the first database connection. A failed first attempt schedules a retry after five seconds. Subsequent connection recovery is handled by the MongoDB driver.
2. [app.ts](../backend/src/app.ts) builds the Express application. It receives a ping function, so tests can simulate an outage without a database. The request logger records method, route pattern, status code and elapsed time. It omits full URLs, request bodies and credentials.
3. [api.ts](../backend/src/routes/api.ts) handles `GET /api/health/db`. [database.ts](../backend/src/config/database.ts) checks the connection and sends a real ping with a two-second timeout. The handler returns a fresh JSON response with caching disabled.
4. An unknown path returns 404. The [error middleware](../backend/src/middleware/http.ts) handles unexpected exceptions with a generic 500. The browser receives no stack trace.
5. SIGINT or SIGTERM stops connection retries, closes the HTTP listener, drains requests and disconnects Mongoose. A ten-second deadline bounds shutdown.

## HTTP contract

The default base URL is `http://127.0.0.1:5000`. Successful responses carry `ok` and `data`. Failures carry `ok` and a short `error` string. The metadata version comes from the backend package.

| GET path | HTTP | Example JSON |
| --- | --- | --- |
| `/api/health` | 200 | `{"ok":true,"data":{"status":"running"}}` |
| `/api/health/db` | 200 | `{"ok":true,"data":{"status":"connected"}}` |
| `/api/health/db` | 503 | `{"ok":false,"error":"Database unavailable"}` |
| `/api/v1` | 200 | `{"ok":true,"data":{"name":"EventLens AI","version":"0.2.0","status":"running"}}` |
| `/api/unknown` | 404 | `{"ok":false,"error":"Route not found"}` |

## Account endpoints

All account paths use the prefix `/api/v1/auth`. Send credentials with browser requests. Writes require the configured Origin, `Content-Type: application/json` and `X-EventLens-Request: 1`. All return the existing ok/data or ok/error envelope.

| Method and path | Body | Success |
| --- | --- | --- |
| POST /register | fullName, email, password | 201 public organiser. Sign in separately. |
| POST /login | email, password | 200 public organiser and a new cookie |
| GET /me | none | 200 current organiser |
| PATCH /profile | fullName only | 200 updated organiser |
| POST /logout | empty JSON object | 200 signedOut true and cleared cookie |

Validation errors return 400, authentication failures 401, prohibited requests 403, duplicate registration 409, oversized JSON 413, unsupported content 415, throttling 429 and unavailable storage 503. An unauthenticated GET /me returns `{"ok":false,"error":"Please sign in again."}`.

[Routes](../backend/src/routes/auth.routes.ts) compose CSRF checks, input limits, rate limiting, sessions and [organiser middleware](../backend/src/middleware/auth.middleware.ts). The [controller](../backend/src/controllers/auth.controller.ts) validates fields, calls [the service](../backend/src/services/auth.service.ts) and formats the response.

## Event routes

See the [event API table](event-management.md) and [guest endpoint](qr-generation.md). The private router reuses session and CSRF checks with a 16 KiB JSON limit. A missing or foreign private event yields 404. Inactive sharing yields 409 for the owner. PNG downloads are binary. Public reads omit session middleware.

## Configuration

Environment variables are named settings supplied to a process when it starts. Node reads `backend/.env` if present when running the npm dev and start scripts. Compose reads backend/.env and overrides the MongoDB address and listening interface for its private network. Use [the local example](../backend/.env.example) for a host process.

| Setting | Local default or requirement |
| --- | --- |
| `MONGODB_URI` | Required. Use the local example or supply a private standard or SRV connection string. Invalid syntax stops startup. |
| `PORT` | Defaults to 5000. Supply an integer from 1 through 65535. |
| `HOST` | Defaults to loopback. Compose listens on all interfaces inside the container, published only on the host loopback. |
| `FRONTEND_URL` | Defaults to `http://127.0.0.1:3000`. Use the browser's exact origin without a trailing slash. |
| `PUBLIC_APP_URL` | Backend setting for guest links. Defaults to the frontend origin. Supply an HTTP(S) origin without credentials, path, query or fragment. |
| `NEXT_PUBLIC_API_URL` | Frontend only. Defaults to `http://127.0.0.1:5000`. Use the base URL without `/api`. |
| `SESSION_SECRET` | Required private signing material. Generate with npm run setup. |
| `SESSION_MAX_AGE` | Absolute lifetime in milliseconds, default 28800000. |
| `NODE_ENV` | development locally, test for tests, production only with HTTPS. |

Next.js bundles public settings into browser code. Restart the development server after changing them and rebuild before running a production build. Keep connection strings and secrets out of public variables. Never share private env files.

## Dependency choices

Express provides routing and middleware, cors sets browser response headers and Mongoose manages database connections. TypeScript and the Node, Express and cors type declarations support development. Node supplies the test runner, HTTP client, env loader and watch mode. Argon2id handles password hashes, express-session manages cookies, connect-mongo stores sessions, Zod validates input, express-rate-limit throttles authentication and Helmet adds HTTP headers.

Part 4 uses qr for local encoding and pngjs for PNG output. @types/pngjs supplies TypeScript declarations and jsQR independently verifies the downloaded destination during tests.

## Part 5 · Private photos

See the [private photo routes](photo-management.md) and [storage configuration](object-storage.md). Use [upload limits](bulk-uploads.md) for file size, concurrency and quota. Only the single-file endpoint accepts multipart.

## Part 6 · Asynchronous photos

See the [processing sequence](asynchronous-processing.md), [worker health and scaling](background-workers.md) and [recovery rules](failure-recovery.md). The owner status route returns counts without exposing the global queue.

## Part 7 · Guest API

See [the endpoint table](guest-authorisation.md) for the dedicated guest controllers, protected synthetic images and owner-only aggregates.
