# Part 4 · [eventId]

page.tsx checks the account before passing the event ID to Workspace. The API must enforce ownership. Check inaccessible and missing events return the same message.
