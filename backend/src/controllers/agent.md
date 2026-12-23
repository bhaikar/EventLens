# Part 3 · controllers

[auth.controller.ts](auth.controller.ts) validates input and returns public fields. Persist a rotated session before success and destroy it before clearing the cookie. A profile edit uses the account from middleware.
