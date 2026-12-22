# EventLens · Part 1

A local organiser dashboard for a future event photo finder. Use it to create and edit event details before adding accounts, photo storage or matching. This is a single-browser prototype. Use fictional event details only.

## Run locally

Use Node.js 24 and npm. In the extracted project root run the following commands.

```sh
cd frontend
npm ci
npm run dev
```

Open [the local dashboard](http://127.0.0.1:3000). No accounts or keys are needed. Keep the terminal open while using the app. Press Ctrl+C to stop it.

## Try this first

1. Select **New event**, enter a name, date and venue, choose a cover and save.
2. Reload. Find your event by searching for the venue. Click the card to edit it.
3. Change the date to yesterday and check **Past**. Today's events appear under **Upcoming**.
4. Try the trash button, cancel, then confirm deletion. Deleting all events should leave an empty list even after reload.

The three examples appear on first use. The list is stored in localStorage under `eventlens.events.v1`. Clearing site data removes your changes. Different browser profiles, ports and hostnames have separate lists. Use one tab when editing. No guest access, uploads or AI processing is included.

## Learn the flow

Start in [page.tsx](frontend/src/app/page.tsx). The dashboard passes the selected record to [Editor.tsx](frontend/src/components/Editor.tsx), which validates the submitted values. The dashboard saves the new list through [storage.ts](frontend/src/lib/storage.ts) and then updates React state. Search and date filters read from this state without modifying the saved list.

Try writing a test for a new filter in [the tests](frontend/tests/events.test.mjs) before changing [events.ts](frontend/src/lib/events.ts). Run `npm test` from frontend. Use `npm run check` for type checks, tests and a production build.

## Work with Codex

Open the extracted project folder containing AGENTS.md. The ZIP excludes Git history. If you want a local baseline, initialise Git in the extracted project root and commit the files after reviewing them.

Start with the verification prompt in [the Codex guide](docs/CODEX.md). Each milestone has a clear stopping point. Ask for the next one when you have tried the current feature.
