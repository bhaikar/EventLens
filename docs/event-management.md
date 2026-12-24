# Managing events

Open the [dashboard](http://127.0.0.1:3000/dashboard) with a fictional account. The dashboard reads MongoDB. The public demo at / keeps its separate example list in localStorage.

## From Save as draft to a card

```mermaid
sequenceDiagram
  actor Organiser
  participant UI as Next.js EventForm
  participant API as Express
  participant DB as MongoDB
  Organiser->>UI: Enter Lantern Night, 2030-04-05, Willow Hall, Festival
  UI->>UI: Check input and disable repeated submission
  UI->>API: POST /api/v1/events with JSON, CSRF marker and cookie
  API->>API: Check origin and request format
  API->>DB: Check session and load active organiser
  API->>API: Zod checks allowed fields. Attach verified ownerId
  API->>DB: Insert Draft with guest access off
  DB-->>API: Event with ObjectId and timestamps
  API-->>UI: 201 with organiser fields
  UI->>API: GET /api/v1/events with local calendar day
  API->>DB: Read owner's page and aggregate totals
  API-->>UI: Items, page information and statistics
  UI-->>Organiser: Show saved draft and updated totals
```

Follow [EventForm](../frontend/src/components/EventForm.tsx), [event-api](../frontend/src/lib/event-api.ts), [routes](../backend/src/routes/event.routes.ts), [controller](../backend/src/controllers/event.controller.ts), [model](../backend/src/models/Event.ts) and [dashboard](../frontend/src/components/EventWorkspace.tsx). A controller translates HTTP into operations. A service holds reusable query logic. Mongoose translates those operations into MongoDB commands.

## CRUD and lifecycle

CRUD means create, read, update and delete. Each row below is relative to `/api/v1/events`. Replace `:eventId` with a private event ID returned by the authenticated list. Writes require the configured Origin, JSON and `X-EventLens-Request: 1`. Send an empty JSON object for actions with no fields.

| HTTP | Path | Result |
| --- | --- | --- |
| POST | / | Create a draft, 201 |
| GET | / | Read one page and the organiser's totals |
| GET | /:eventId | Read a single event |
| PATCH | /:eventId | Update only supplied editable fields |
| DELETE | /:eventId | Delete the event and its guest link |
| POST | /:eventId/publish | Publish a draft or republish an archive |
| POST | /:eventId/archive | Archive and revoke guest access |
| GET, POST, DELETE | /:eventId/guest-link | Read, issue or rotate, or revoke the link |
| GET | /:eventId/qr.png | Download the current invitation as PNG |

Create requires name (1–80 characters), venue (1–100), eventDate and category. Optional fields are description (up to 2,000 characters), coverTheme (Wave by default, Sunset or Bloom), guestLinkExpiresAt (a future instant with an offset or null) and showVenueToGuests (false by default). Categories are College Event, Hackathon, Wedding, Birthday, Conference, Corporate, Festival, Concert and Other. The [validator](../backend/src/validators/event.validator.ts) rejects extra fields.

Publishing alone keeps access off. Use **Manage → Generate guest link** to enable the public view. Archiving preserves the record for later review. Republishing leaves the previous link revoked. Deletion is permanent.

## Dates, search and pages

The date string `2030-04-05` means April 5 everywhere. Display it using a UTC formatter to prevent midnight conversion from moving it a day. The browser sends its local day as `today`. The API falls back to today's UTC date. A later date is Upcoming, an equal one is Today and an earlier one is Past. Lifecycle is independent. A future archive still counts as Upcoming. The original demo groups today with Upcoming. Expiry is different. The form converts a local date and time to a UTC instant, and the API compares it with the server clock.

Example request after signing in

```http
GET /api/v1/events?search=willow&category=Festival&status=Published&period=Upcoming&today=2030-04-01&sort=date&page=1&limit=9
```

Search matches literal text in the name or venue regardless of case. Filters intersect. Use inclusive `from` and `to` dates for a custom range. Sort by `newest` (default), `oldest`, `date`, `date-desc` or `name`. Ties use the ID. Pagination requests a small slice. Page 2 with limit 9 skips the first nine matches. Limit defaults to 9 and cannot exceed 50. The result's total counts matches. The four stats count all of this organiser's records even during a search.

## Try it

1. Create Lantern Night and a second event on today's date. Filter by Today, then Draft. Compare the card count with the total.
2. Edit Willow Hall to Lantern Hall. Refresh and search for Willow. Clear filters, publish the event and check that guest access stays off.
3. Follow the [ownership exercise](event-ownership.md) and [QR exercise](qr-generation.md) before deleting the practice event.

## Part 5 · Private photos

Choose Manage photos for the [private gallery](photo-management.md). Deleting an event revokes access and schedules removal of its originals and derivatives.

## Part 7 · Guest activity

The [guest panel](privacy-and-retention.md) reports current session counts within retention. Only local opt-in enables the Create demo event action. Regular events cannot be edited into synthetic fixtures.
