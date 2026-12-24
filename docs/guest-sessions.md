# Guest sessions

A guest session lets the browser return to one event without a registration form. The public invitation opens the landing page. A separate random cookie identifies a server record after the guest starts a visit. Choosing to start a visit leaves consent Pending.

| Property | Organiser | Guest |
| --- | --- | --- |
| Cookie | eventlens.sid | eventlens.guest |
| Server storage | express-session with connect-mongo | Dedicated GuestSession documents |
| Identity | Active registered account | Temporary opaque identifier |
| Scope | Events owned by the signed-in account | One event and one invitation version |
| Authority | Management, private photo operations | Eligible synthetic results with current consent |

The API generates 32 random bytes and stores a SHA-256 digest of the guest cookie. The raw value stays in the HTTP-only cookie. It is host-only, SameSite=Lax, restricted to /api/v1 and Secure in production. Use 127.0.0.1 consistently for local HTTP. Never put a session token in browser storage, a query parameter or a log. The context value returned to the browser detects stale tabs on writes. It cannot authenticate a request.

## What the server checks

[guestSession.service.ts](../backend/src/services/guestSession.service.ts) finds an Active, unexpired record by digest. The event must still exist, be Published, allow guest access and have a live nonce whose digest matches the stored invitationVersion. The server checks expiry even before MongoDB removes the row. lastAccessedAt is sampled at most once per minute and does not extend the session.

The current browser profile keeps one guest cookie. Starting a different event replaces that cookie. Other tabs recheck and clear stale content. Use independent browser contexts to represent independent guests. Ending a session marks it Revoked, clears discovery, removes the cookie and leaves the organiser session alone. Even a copied old guest cookie can no longer restore that session. The link may open a new temporary visit while valid.

## Database relationships

```mermaid
erDiagram
  USER ||--o{ EVENT : owns
  EVENT ||--o{ GUEST_SESSION : scopes
  GUEST_SESSION ||--|| CONSENT_RECORD : embeds
  GUEST_SESSION ||--o| DISCOVERY_REQUEST : embeds
  DISCOVERY_REQUEST ||--o{ PHOTO_MATCH : embeds
  PHOTO_MATCH }o--|| SYNTHETIC_SCENE : selects
  EVENT ||--o{ PHOTO : contains
```

[GuestSession.ts](../backend/src/models/GuestSession.ts) embeds one ConsentRecord, an optional current DiscoveryRequest and up to six PhotoMatch entries. Consent has a fresh subdocument ID on each decision. Matches inherit event, guest, provider and expiration from their parent. The short bounded array permits one atomic update for withdrawal. It contains no organiser Photo references. The synthetic scene catalog lives in code.

A unique hash index finds a session, a sparse unique request-key index locates queued work, compound indexes support event totals and reconciliation, and a TTL index removes expired documents. See [retention](privacy-and-retention.md) and [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

**Exercise** End a guest session in an organiser preview tab. Check that your dashboard still works and that opening the invitation again requires a new participation decision.
