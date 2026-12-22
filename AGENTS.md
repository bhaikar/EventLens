# EventLens development

## Standing workflow

- Work on one requested part at a time. Stop at its acceptance criteria in docs/CODEX.md and wait for explicit instructions before starting the next part. Roadmap entries are plans only.
- Before editing, read the root [agent.md](agent.md) and each applicable folder's agent.md. Create an agent.md in every new project folder. Exclude Git internals, installed dependencies, caches and generated output.
- At every checkpoint, update the root agent.md with the part, changes, checks and remaining work. Update the agent.md of each affected folder in the same commit, including changes to its responsibilities, interfaces or checks.
- Create a branch for a new part or independent change when needed. Create tagged releases for release milestones and add or update GitHub Actions when build, test or release automation needs change.
- Review the diff, run the relevant checks, commit and push every checkpoint to the intended remote branch. Verify the remote commit matches local HEAD. If a push is blocked, retain the local commit and report its hash and the blocker. Never guess a destination or force-push over someone else's work.

## Project conventions

- Work on the requested part only. The current baseline is Part 1. Read README.md and docs/CODEX.md for context and preserve unrelated changes.
- Keep the Next.js App Router, TypeScript and Tailwind app in frontend. Use npm and commit the lockfile with dependency changes.
- Teach as you build. Give a short plan, then implement, test and explain the data flow with one concrete example. End with a manual check the learner can try and mention anything unverified.
- Run npm run check in frontend for code changes. Check the affected flow at phone and desktop widths when browser tools are available.
- Keep secrets out of source, logs and chat. Use placeholder values in example env files. Use fictional fixtures. Do not upload real attendees' images, deploy publicly or create paid resources during local exercises.
- Keep local demo data separate from authenticated accounts. Never treat possession of an event QR code or a selfie as proof of access to private photographs.
