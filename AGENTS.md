# EventLens development

## Standing workflow

- Apply [resource management](docs/resource-management.md) and the [two-device plan](docs/distributed-architecture.md) to every subsequent milestone. Inspect memory before changes and during builds. Run heavy checks sequentially. Keep one worker, one active photo job, two uploads, Redis at 256 MiB and routine synthetic batches of 5–10. Keep inference off. Reserve large benchmarks, model downloads and inference for the second device after approval. Keep the laptop usable offline with the isolated mock.

- Work on one requested part at a time. Stop at its acceptance criteria in docs/CODEX.md and wait for explicit instructions before starting the next part. Roadmap entries are plans only.
- Before editing, read the root [agent.md](agent.md) and each applicable folder's agent.md. Create an agent.md in every new project folder. Exclude Git internals, installed dependencies, caches and generated output.
- At every checkpoint, update the root agent.md with the part, changes, checks and remaining work. Update the agent.md of each affected folder in the same commit, including changes to its responsibilities, interfaces or checks.
- Create branches and tagged releases when needed. GitHub Actions is deferred until explicitly requested.
- Push every reviewed EventLens checkpoint to GitHub by default, including the combined Parts 1–3 checkpoint. Only pause pushing if the user explicitly requests it or a check fails.
- Review the diff, run the relevant checks, commit and push every checkpoint to the intended remote branch. Verify the remote commit matches local HEAD. If a push is blocked, retain the local commit and report its hash and the blocker. Never guess a destination or force-push over someone else's work.

## Project conventions

- Part 7 covers event-scoped guest sessions, versioned participation and synthetic discovery. Read README.md, docs/CODEX.md, docs/authentication.md, docs/security.md, docs/event-management.md, docs/event-ownership.md and docs/qr-generation.md. Read docs/object-storage.md, docs/photo-management.md, docs/bulk-uploads.md and docs/image-processing.md. Read docs/asynchronous-processing.md, docs/redis.md, docs/bullmq.md, docs/background-workers.md, docs/failure-recovery.md and docs/performance-benchmarks.md. Read docs/guest-portal.md, docs/guest-sessions.md, docs/consent-management.md, docs/photo-discovery.md, docs/guest-authorisation.md and docs/privacy-and-retention.md. Wait for explicit instructions before Part 8.
- Keep Next.js App Router, TypeScript and Tailwind in frontend. Use Node.js 24, Express and strict TypeScript in backend, with Mongoose and MongoDB. Use npm per package and maintain both lockfiles.
- Docker Compose runs the API, a separate worker, private Redis, MongoDB and SeaweedFS with separate named volumes. Preserve existing databases and volumes. Only publish MongoDB on loopback for explicit host development or temporary isolated tests. Keep events in the browser demo at /, separate from /dashboard and /profile.
- Use Argon2id, server-side express-session with connect-mongo, HTTP-only cookies, strict Zod allowlists, CSRF protection, credentialed single-origin CORS and express-rate-limit. Confirm account status and role on the server. Keep auth data out of browser storage. Use 127.0.0.1 for both local ports.
- Use npm --prefix backend run setup to create an ignored env file. Never display secrets or resolved Compose configuration. Run npm --prefix backend run test:integration for account, event, sharing and photo changes. Keep all ignored environment files private.
- Filter private events by the active session owner in MongoDB, including statistics and QR access. Keep eventDate a calendar date and expiry an instant. Use PUBLIC_APP_URL for guest links, never log raw tokens and return only approved metadata with no-store.
- Authorise every photo operation using the active organiser and owned event. Preserve original bytes and enforce signature, decode, quota and size checks. Never publish storage ports or keys. Use generated non-personal fixtures and disposable containers for tests.
- Keep photo processing durable in MongoDB. Return 202 only after saving the original. Put only IDs and a version in Redis. Keep jobs idempotent and test crash recovery on disposable services. Preserve all named volumes and scale workers independently.
- Keep guest and organiser sessions separate. Revalidate invitations, consent and match scope for every guest media request. Only the opt-in local demo may use the synthetic catalog. Never route organiser photos to the mock provider. No camera, selfie, biometric data or AI work in Part 7. Verify guest flows at 1440, 390 and 360 pixels.
- Teach as you build. Give a short plan, then implement, test and explain the data flow with one concrete example. End with a manual check the learner can try and mention anything unverified.
- Run npm run check in frontend and backend for code changes. Validate docker compose config --quiet, exercise the health endpoints and check affected flows at phone and desktop widths when tools are available.
- Keep secrets out of source, logs and chat. Use placeholder values in example env files. Use fictional fixtures. Do not upload real attendees' images, deploy publicly or create paid resources during local exercises.
- Keep local demo data separate from authenticated accounts. Never treat possession of an event QR code or a selfie as proof of access to private photographs.
