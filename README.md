# EventLens AI · Part 10.1

## Part 10.1 · Continuous integration

Run `npm run ci:quick` after installing local dependencies. Use `npm run ci:full -- --plan` to preview the full workflow. Read [continuous integration](docs/continuous-integration.md) and [pipeline architecture](docs/pipeline-architecture.md). Verification stops before deployment.

## Part 9.3 · Guest downloads

Guest galleries now include temporary history, repeat downloads and removal. Event owners can allow WebP and ZIP separately and inspect aggregate UTC activity under Guest downloads. See [download history](docs/download-history.md), [download analytics](docs/download-analytics.md) and [local startup](run.md).

[Guest ZIP downloads](docs/bulk-downloads.md) allow guests to select approved demo photos and save one bounded archive.

[Individual guest demo downloads](docs/guest-downloads.md) are available for approved synthetic gallery matches only.

[Choose local or FastAPI mock discovery](docs/ai-provider-integration.md). The local mock remains the default.

[Run EventLens on Windows](run.md) for daily startup, first-time setup and troubleshooting.

Continuing from another account? Start with the [project handover](HANDOVER.md).

Organisers can register, sign in and update their profile. The signed-in dashboard saves each organiser's events in MongoDB. Owners can publish events and share revocable QR invitations. Manage private photos from an owned event. MongoDB holds metadata while a private SeaweedFS bucket holds originals and WebP derivatives. The original event editor remains a separate browser demo. Use fictional details.

## Development machines

Apply [resource management](docs/resource-management.md) and the [two-device plan](docs/distributed-architecture.md) to every subsequent milestone. Inspect memory before changes and during builds. Run heavy checks sequentially. Keep one worker, one active photo job, two uploads, Redis at 256 MiB and routine synthetic batches of 5–10. Keep inference off. Reserve large benchmarks, model downloads and inference for the second device after approval. Keep the laptop usable offline with the isolated mock.

## Start the project

Install Node.js 24, npm and Docker with Compose v2. Start the Docker engine. In the project root run the following.

```sh
npm --prefix frontend ci
npm --prefix backend ci
npm --prefix backend run setup
docker compose build backend
docker compose build worker
docker compose up -d --scale worker=1 --wait
npm --prefix frontend run dev
```

Open [Create account](http://127.0.0.1:3000/register), then [Sign in](http://127.0.0.1:3000/login). Check the [dashboard](http://127.0.0.1:3000/dashboard) and [profile](http://127.0.0.1:3000/profile). Use 127.0.0.1 consistently. Setup generates a private secret only if backend/.env is absent. If upgrading from an existing env file, follow the [development guide](docs/development.md).

The status indicators should change from checking to connected. Open [API health](http://127.0.0.1:5000/api/health), [MongoDB health](http://127.0.0.1:5000/api/health/db) and [API information](http://127.0.0.1:5000/api/v1) to see the JSON responses.

Stop Next.js with Ctrl+C and the containers with `docker compose stop`. Restart with `docker compose up -d --wait` and `npm --prefix frontend run dev`. See [development](docs/development.md) for local Express, environment settings, tests, production builds and restart exercises.

## Try the simulated guest portal

After setup run the following commands in the project root.

```sh
npm --prefix backend run demo:enable
docker compose up -d --scale worker=1 --wait
```

In the organiser dashboard choose **Create demo event**, publish the synthetic festival, generate its guest link and preview it. Only this dedicated development event supports fictional profiles and preset scenes. No camera or biometric information is used. Regular invitations still cannot open private photos. See [guest setup](docs/guest-portal.md), [how sessions work](docs/guest-sessions.md), [participation](docs/consent-management.md), [discovery](docs/photo-discovery.md), [guest API rules](docs/guest-authorisation.md) and [retention](docs/privacy-and-retention.md).

[Part 7 test results and learning exercises](docs/part-7-report.md)

## Private photo workers

The local stack runs Express, MongoDB, SeaweedFS, Redis and an independent Node worker. Uploads return HTTP 202 when the private original and pending work are saved. Leave the worker running for the gallery to reach Ready. Setup adds missing local Redis settings without rotating existing credentials.

- [Part 6 verification report and learning exercises](docs/part-6-report.md)
- [Follow a photo from selection to Ready](docs/asynchronous-processing.md)
- [Redis](docs/redis.md) and [BullMQ](docs/bullmq.md)
- [Inspect or scale workers](docs/background-workers.md)
- [Recover interrupted work](docs/failure-recovery.md)
- [Compare acknowledgement and completion times](docs/performance-benchmarks.md)

## Try the organiser dashboard

Choose **Create event** and save a fictional draft. Open **Manage**, publish, then generate a guest link. Preview it and download the QR PNG. Regenerate the link and refresh the old preview. The old invitation should be unavailable. Loopback links work only on this computer.

## Try a private gallery

Open **Manage → Manage photos**. Select synthetic JPEG, PNG or WebP files. Check the queue, open a preview, download an original and try uploading a duplicate. Only the owner can view these files. Regular guest invitations show approved event details. The opt-in demonstration can also provide synthetic posters.

- [Storage setup and inspection](docs/object-storage.md)
- [Photo schema and API](docs/photo-management.md)
- [Upload flow and benchmarks](docs/bulk-uploads.md)
- [Processing and image formats](docs/image-processing.md)

## Try the separate [local demo](http://127.0.0.1:3000/)

1. Select **New event**, enter Lantern Night, tomorrow's date and Willow Hall, choose a cover and save.
2. Refresh and search for Willow Hall. Edit the date to yesterday. Check **Past**. Today's events appear under **Upcoming**.
3. Cancel deletion, then confirm it. Refresh again. Deleting every event leaves an empty list.

Three examples appear on first use. The list is stored in localStorage under `eventlens.events.v1`. Clearing site data removes your changes. Different browser profiles, ports and hostnames have separate lists. Use one tab when editing. Accounts never import this demo data. Private uploads require a signed-in organiser. Matching remains deferred.

## Learn the project

- [Event management](docs/event-management.md) follows one draft from the form to MongoDB and lists the API routes.
- [Ownership](docs/event-ownership.md) explains the schema, indexes and organiser isolation.
- [QR generation](docs/qr-generation.md) explains link privacy, expiration and revocation.
- [Authentication](docs/authentication.md) follows a sign-in from the browser to MongoDB.
- [Security](docs/security.md) explains the session controls and limitations.

- [Architecture](docs/architecture.md) traces a saved event and an API request through the app.
- [Backend](docs/backend.md) explains Express, the JSON responses and settings.
- [Database](docs/database.md) explains MongoDB, Mongoose and named volumes.
- [Development](docs/development.md) contains the commands for both run modes.
- [Milestones](docs/CODEX.md) and [project instructions](AGENTS.md) define where each part stops.

## Run checks

```sh
npm --prefix backend run check
npm --prefix frontend run check
npm --prefix backend run test:integration
docker compose config --quiet
```

Both npm checks run TypeScript, automated tests and a production build. The separate integration suite starts and removes its own disposable MongoDB, Redis and SeaweedFS containers. It exercises a database restart and an outage without using the Compose volume.
