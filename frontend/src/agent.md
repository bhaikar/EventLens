# Source map

- [app](app/agent.md) owns routes, browser state and styling.
- [components](components/agent.md) owns the editor and cover artwork.
- [lib](lib/agent.md) owns event rules and browser storage.

## Part 1 · Workflow checkpoint

The editor submits a validated record to the dashboard. The dashboard saves the next list before updating React state. Keep this guide current when data flow or folder responsibilities change, and update each affected child guide in the same checkpoint.
