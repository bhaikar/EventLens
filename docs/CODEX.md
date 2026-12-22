# One part per Codex session

Open the project root in Codex. Use one prompt at a time. Part 1 already runs. The remaining parts below describe future work.

## Part 1 · Verify and understand the dashboard

> Read AGENTS.md and README.md. Verify Part 1 only. Check Node, run npm ci and npm run check inside frontend, then start the dev server. Give me the local URL. Walk me through one click on Create event, from the form through validation and localStorage to the updated card. Fix any reproducible setup or Part 1 bugs and rerun checks. Stop before adding Supabase.

**Pass when** a new event survives refresh, editing updates its date filter and confirmed deletion survives refresh.

## Part 2 · Organiser authentication

> Read AGENTS.md. Implement Part 2 only. Add Supabase email/password sign-up, email confirmation handling, login, logout and a server-protected organiser route in the existing Next.js app. Check the current Supabase SSR documentation before coding. Keep the Part 1 local demo distinct from authenticated pages. Give signed-in users a simple empty workspace for now. Use a local Supabase project if available, track local configuration and document setup with placeholder environment values. Never ask for secret keys in chat. Add tests for signed-out redirects and logout. Check for errors with missing configuration. Run npm run check and report which auth flows you actually exercised. Explain how the session reaches the server, then stop before adding event tables.

**Pass when** a signed-out visitor cannot open the organiser page, a verified user can sign in and refresh, and logout blocks access again. Record any untested live flows.

## Part 3 · Persistent private events

> Implement Part 3 only. Create a versioned PostgreSQL migration for organiser-owned events and row-level security for select, insert, update and delete. Use the authenticated user session. Reuse the editor and filters from Part 1. Keep the demo separate. Test with two local users and verify neither can view or change the other's records, including via direct database API requests. Run the existing checks and explain one permission test. Stop before QR codes.

**Pass when** an organiser can see the same events in a second signed-in browser and another account cannot read or edit them.

## Later milestones

| Part | One outcome to demonstrate |
| --- | --- |
| 4 | A revocable QR link opens a guest landing page containing only approved event metadata. |
| 5 | The organiser can upload private photos, retry failures and see thumbnails. |
| 6 | A background worker handles duplicate jobs, retries and deletion using fictional fixtures. |
| 7 | A guest can consent, withdraw or use an alternative flow. Test gallery permissions with simulated matches before introducing biometrics. |
| 8 | Evaluate a licensed matching provider in an isolated, approved test. Measure wrong and missed matches and review the risk of someone submitting another person's photo. |
| 9 | Test private downloads, removal requests, retention and cross-event isolation before a controlled pilot. |
