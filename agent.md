# EventLens checkpoint guide

Read [AGENTS.md](AGENTS.md) for the standing workflow, [README.md](README.md) for setup and [docs/CODEX.md](docs/CODEX.md) for each part's acceptance criteria.

## Part 1 · Local dashboard

- The verified baseline is a browser-only organiser dashboard. Authentication and photo processing are future work.
- The [docs guide](docs/agent.md) covers milestone instructions. The [frontend guide](frontend/agent.md) maps the application and tests.
- For example, creating Lantern Night at Willow Hall validates the form, writes the event list to localStorage and updates the dashboard. After refresh, searching for Willow Hall finds the saved card.

## Part 1 · Workflow checkpoint

Added standing Git and documentation rules and a guide for every project folder. No application changes. The previous Part 1 verification passed TypeScript, all five tests, the production build and Chromium checks at 390 and 1440 pixels. Verified eight guides and 25 relative links. Initialized Git on main for the extracted baseline.

## Part 1 · GitHub checkpoint

Configured origin for the public [EventLens repository](https://github.com/bhaikar/EventLens). Pushed the Part 1 baseline and verified that GitHub main matched local commit e3c5064. Local main now tracks origin/main. Only this guide changed, so the application checks above still apply.

## Part 2 · Local backend and database foundation

The [Express API](backend/agent.md) exposes liveness, MongoDB ping and version endpoints. The dashboard polls only the two health endpoints. Saving Lantern Night still writes only to browser storage. See the [architecture](docs/architecture.md) and [runbook](docs/development.md) for both start modes.

Both strict checks and production builds passed, with seven frontend and six backend tests. Both Compose configurations validated. The default stack passed live HTTP and browser checks. During a MongoDB stop, database health returned 503 and liveness stayed at 200. The API recovered and the temporary marker survived restart. Only that marker was removed. Allow extra time for the initial MongoDB shell health probe on this machine.

Chromium checks at 390 and 1440 pixels passed. A separate blocked-request check verified offline editing. The optional host database override, a hosted SRV connection and physical phones were not exercised end to end.

Part 2 was kept local pending the combined checkpoint.

## Part 3 · Organiser accounts

See [authentication](docs/authentication.md) and [security](docs/security.md). Registration stores a normalised email and Argon2id hash. Login rotates a MongoDB-backed session. The dashboard and profile check it with Express. The demo remains separate. Use [the runbook](docs/development.md) for setup.

Both builds passed, with seven frontend tests, seven backend tests and ten isolated Docker integration tests. Browser checks at 390 and 1440 pixels passed for accounts, service retry and the local demo. The integration suite covered session expiry and MongoDB outage recovery. Production TLS, physical devices and other browser engines remain unverified.

## Parts 1–3 · Git checkpoint

Commit `9fdb92c` covers the Part 1 baseline, Part 2 infrastructure and Part 3 organiser accounts.

Reviewed the source, tests, configuration, generated festival artwork, documentation and npm lockfiles. Extended .gitignore for credential files, private media, database backups and browser session artifacts. Only placeholder env examples belong in Git.

Node 24 passed both type checks and production builds, seven frontend tests, seven backend tests and ten isolated MongoDB integration tests. Both Compose configurations validated. The API and MongoDB health endpoints returned 200 and anonymous account access returned 401. The existing eventlens_mongo_data volume stayed mounted. This checkpoint introduced no application changes. The previous browser results above still apply.

## GitHub workflow checkpoint

Push each reviewed checkpoint by default and verify the intended remote branch against local HEAD. The combined checkpoint matched the previously tested tree, and GitHub main was at its parent before the push. Only project instructions changed in this follow-up. Wait for explicit instructions before Part 4.

## Maintaining this guide

Update this file at every checkpoint. Record what changed, what passed, what remains unverified and where to stop. Keep affected folder guides current. Follow the Git rules in [AGENTS.md](AGENTS.md) and any explicit instructions for the current part.
