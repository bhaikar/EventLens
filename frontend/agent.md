# Frontend

Follow the [project workflow](../AGENTS.md) and the [Next.js instructions](AGENTS.md). Use Node 24 and npm here. Run `npm ci` for a clean install, `npm run dev` for the local dashboard and `npm run check` for TypeScript, tests and the production build.

## Part 2 · Backend and database foundation

The dashboard checks the separate Express API. NEXT_PUBLIC_API_URL in [.env.example](.env.example) is a public base URL. Run the [standard stack](../docs/development.md) to verify both services. Keep private database settings outside the frontend.

## Part 1 · Workflow checkpoint

The app uses Next.js App Router, React, TypeScript and Tailwind. See the [source map](src/agent.md) and [test guide](tests/agent.md). The demo requires no account or keys. Keep generated output and dependencies out of commits. Update this guide with setup, script or dependency changes and include the lockfile with dependency changes.

## Part 3 · Accounts

Keep the local demo at /. Organiser routes use Next.js server checks and the same 127.0.0.1 host as Express. Verify login, register, dashboard and profile at phone and desktop widths.

## Part 4 · Events

Keep guest routes out of request logs, block indexing and avoid caches in next.config.ts. Check both authenticated and anonymous views with npm run check and a browser.

## Part 5 · Private photos

React Dropzone feeds the authenticated request queue. Keep storage credentials out of NEXT_PUBLIC settings. Verify production build, preview decoding, download and bulk selection.

## Part 6 · Background processing

Uploading and processing are separate. Verify the owner gallery on a phone and desktop with workers stopped and restarted. Run npm run check.

## Part 7 · Guest portal

Use the local demo event button only when enabled by the API. Check public and organiser experiences with independent browser contexts. Run check and verify 1440, 390 and 360 pixel layouts.

## Part 8.2

Keep one simulated guest interface for both providers. Verify retry, cancellation and refresh.

## Part 9.1

Keep demo downloads limited to a single card or viewer action. Check keyboard, narrow widths and errors. Keep organiser originals private.

## Part 9.2

Preserve individual downloads while selecting bounded demo ZIPs. Verify touch, keyboard, retry and cancellation.

## Part 9.3

Test the gallery and management download controls at desktop and phone widths. No client-side history storage.
