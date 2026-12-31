# Editor and covers

[Editor.tsx](Editor.tsx) handles form input, validation and delete confirmation. [Cover.tsx](Cover.tsx) draws Wave, Sunset and Bloom using SVG.

## Part 2 · Backend and database foundation

[Connectivity.tsx](Connectivity.tsx) polls the backend and database status every 15 seconds. Keep visible state labels and clean up network requests and timers on unmount. Connectivity must never disable event editing.

## Part 1 · Workflow checkpoint

New events receive an ID. Edits keep the original ID. The editor calls the dashboard's commit function with a validated record or, after confirmed deletion, null. Cancel must leave the saved event intact. Check these interactions and update this guide when component behavior or props change.

## Part 3 · Accounts

[AuthForm.tsx](AuthForm.tsx) validates password confirmation. [Workspace.tsx](Workspace.tsx) revalidates the current organiser and handles logout and profile edits. Keep actions disabled until hydration. Verify rejected sessions separately from service outages.

## Part 4 · Events

EventWorkspace loads owner data and actions. EventForm handles local validation and unsaved changes. Management controls publication, sharing, preview and download. Test both view modes and revoked invitations.

## Part 5 · Private photos

UploadQueue owns temporary browser URLs and bounded XHR transfers. PhotoGallery handles selection, preview, download and deletion. Check private image CORS, progress and error states.

## Part 6 · Background processing

UploadQueue polls bounded selections, PhotoGallery refreshes active albums and restores state on reload. Stop idle polling. Show transfer percentages only for network progress.

## Part 7 · Guest portal

CreateDemo and GuestAnalytics are authenticated organiser controls. Never show raw guest records. Verify activity counts for the current event only.

## Part 9.3

DownloadAnalytics shows owner-only UTC totals and updates download flags through the settings endpoint.
