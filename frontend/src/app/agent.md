# Dashboard

[layout.tsx](layout.tsx) loads fonts and [globals.css](globals.css). [page.tsx](page.tsx) loads local events after mount, manages the editor and shows cards filtered by date and search.

## Part 2 · Backend and database foundation

The header renders the service indicators independently from dashboard load state. Check text, wrapping and event controls at phone and desktop widths with the API online and unavailable.

## Part 1 · Workflow checkpoint

Keep the saved list intact when filtering. Save changes before updating state so a failed write cannot appear successful. If saved data cannot be read, show an error and disable creation. Check the affected flow at phone and desktop widths and update this guide when routes, layout or dashboard behavior change.

## Part 3 · Accounts

[accounts.css](accounts.css) styles authentication and workspace views. Keep the four account routes dynamic. Keep demo storage confined to the original page.

## Part 4 · Events

management.css styles the event workspace and guest invitation. Check /dashboard, /dashboard/events/[eventId] and /e/[guestToken] independently of /.

## Part 5 · Private photos

Private photo pages require a server session. Keep their styles route-specific. Check both phone and desktop layouts.

## Part 7 · Guest portal

The guest experience stays under the signed e route. Preserve no-store and no-referrer. Never put guest identifiers in logs or browser storage.

## Part 8.2

Keep provider switching server-side. Verify guest state transitions on phone and desktop.

## Part 9.1

Guest download controls belong only to the authorised gallery. Verify refresh and revocation.

## Part 9.2

Keep bulk controls within the guest gallery. Verify empty and changed sessions.

## Part 9.3

Keep guest history separate from owner-only aggregate reporting.
