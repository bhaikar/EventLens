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

**Next step** — Wait for explicit instructions before Part 2.

## Maintaining this guide

Update this file at every checkpoint. Record what changed, what passed, what remains unverified and where to stop. Keep affected folder guides current in the same commit. Push each checkpoint and report its verified branch and hash, or explain any blocker.
