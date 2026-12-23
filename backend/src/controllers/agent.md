# Part 3 · controllers

[auth.controller.ts](auth.controller.ts) validates input and returns public fields. Persist a rotated session before success and destroy it before clearing the cookie. A profile edit uses the account from middleware.

## Part 4 · Events

event.controller.ts checks owner filters on every private write. guest.controller.ts separates authenticated link and PNG actions from public metadata. Test expired deadlines and inaccessible IDs.
