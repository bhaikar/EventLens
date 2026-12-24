# Who owns an event?

Authentication answers “Who signed in?” Authorisation answers “Can that account perform this operation on this record?” Each organiser can have many events. Each event has one owner.

```mermaid
erDiagram
  USERS ||--o{ EVENTS : owns
  USERS ||--o{ SESSIONS : signs_in
  USERS {
    ObjectId _id PK
    string email UK
    string role
    boolean isActive
  }
  EVENTS {
    ObjectId _id PK
    ObjectId ownerId FK
    string name
    string description
    string eventDate
    string venue
    string category
    string coverTheme
    string status
    boolean guestAccessEnabled
    date guestLinkExpiresAt
    boolean showVenueToGuests
    string guestNonce UK
    date createdAt
    date updatedAt
  }
  SESSIONS {
    string _id PK
    string session
    date expires
  }
```

An ObjectId is a 12-byte identifier, commonly displayed as 24 hexadecimal characters. Knowing it confers no permission. In [Event.ts](../backend/src/models/Event.ts), ownerId is immutable and references the User model. A Mongoose reference tells Mongoose which model to look up if asked. MongoDB does not automatically enforce foreign keys or cascade deletes. The relationship to a session runs through the userId inside its serialised session data.

## Trace a private operation

1. The browser sends the HTTP-only cookie. The session store retrieves the server-side userId. [Middleware](../backend/src/middleware/auth.middleware.ts) checks session expiry, account activity and role.
2. The server attaches the verified user. Zod refuses ownerId, status, token material, timestamps and other unexpected fields in event edits.
3. [owned](../backend/src/services/event.service.ts) creates a filter equivalent to `{ _id: eventId, ownerId: verifiedUser._id }`. The database checks both conditions in the same read, update or delete. QR and guest settings use the same owner filter. A malformed, missing or foreign ID produces the same 404 for an otherwise valid request.
4. Lists and counts begin with ownerId. The first statistics aggregation stage matches that owner. A database failure yields 503. There is no fallback to browser events or anonymous access.

## Why indexes matter

An index is a sorted lookup structure. A compound index uses several fields in sequence. Owner first lets MongoDB narrow a query to one organiser. The event indexes support calendar order, newest first, category and status. The optional nonce has a sparse unique index so many documents can omit it. Expiration is checked on each guest read. A TTL index on event expiry would delete the whole event, so only sessions use TTL cleanup.

Each index costs disk space and extra writes. Arbitrary substring searches and name sorting can still scan or sort one owner's results. Deep offset pagination also has a cost. Revisit those choices with measured workloads.

## Try it

Create two fictional accounts in separate browser profiles. Create a private draft as Alice. Open its **Manage** URL as Bob. Expect “Event not found” and no change in Bob's statistics. Try a made-up 24-digit ID. Compare the responses. Run `npm --prefix backend run test:integration` to see the same rule tested for updates, deletion, lifecycle, QR and link operations in both directions.

## Part 5 · Private photos

Every [photo record](photo-management.md) references its parent event and owner. Each request checks the event first and then scopes the photo query by both references.
