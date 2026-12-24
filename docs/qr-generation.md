# From an event to a QR invitation

A QR code is a grid of squares that encodes text. Here the text is a URL. A scanner recovers the URL, then the server decides what the visitor may see.

```mermaid
flowchart LR
  A[Owner session] --> B[Check owner, publication and expiry]
  B --> C[Generate random nonce and sign it]
  C --> D[(Event stores nonce and access settings)]
  C --> E[Guest URL]
  E --> F[qr matrix and pngjs image]
  F --> G[Scan or preview]
  G --> H[Next guest page]
  H --> I[Public metadata API]
  I --> J{Signature and current database state valid?}
  D --> J
  J -->|Yes| K[Approved event fields]
  J -->|No| L[Unavailable]
```

## Issue and display

1. Set the backend's optional `PUBLIC_APP_URL` to the frontend origin, for example `http://127.0.0.1:3000`. It defaults to FRONTEND_URL. A loopback address on a phone points to the phone itself. Use **Preview** on the same computer in local development.
2. Open **Manage**, publish the event and select **Generate guest link**. The [guest service](../backend/src/services/guest.service.ts) generates 32 random bytes with Node crypto. It signs the base64url nonce with HMAC-SHA256 using a key derived for this purpose from the session secret. A signature lets the server check that it issued the token.
3. MongoDB stores only the nonce as a hidden field alongside access settings. The owner can retrieve the URL again because the server can reproduce the signature. A database nonce alone cannot open the page. The URL uses `/e/<nonce>.<signature>` with no user ID, event ID, password or session cookie. Changing the session secret invalidates outstanding signatures as well as cookies.
4. The [PNG renderer](../backend/src/services/qr.service.ts) uses [qr](https://github.com/paulmillr/qr) to create the square matrix with a four-module white border. pngjs writes each square as 12 by 12 pixels. No invitation is sent to an external QR service. The owner can download the image or copy the URL. The integration test reads the PNG and uses jsQR to decode it independently.

## Validate every visit

The public page at `/e/[guestToken]` makes a server-side request to `GET /api/v1/guest/:guestToken` without forwarding account cookies. The API checks the token format and signature, then requires a matching current nonce, Published status, guest access enabled and an absent or future expiry. It returns only name, eventDate, coverTheme, access and optionally venue. Description, account data, management IDs and private media stay private.

The private API requires an organiser session and owner match for **every** link and PNG operation. A guest link never supplies that authority. Treat an invitation as shareable by anyone who receives it. Keep sensitive details out of public names and venues.

| Change | Previously printed code |
| --- | --- |
| Regenerate | Replacing the nonce invalidates the old code in the same database write. |
| Disable or archive | Removes the nonce. Re-enabling or republishing cannot restore that code. |
| Expire | Fails at the server deadline. Changing an already expired deadline clears the old link. |
| Delete | No event remains to match. |

Invalid, expired or revoked invitations return the same API 404. Storage failure returns 503. Page and API use no-store and noindex. The [portal](guest-portal.md) rechecks active access periodically and after returning to the tab. A new request is denied immediately after revocation. Already viewed information and screenshots cannot be recalled. Keep tokens out of logs, analytics and support messages. A URL may remain in browser history.

## Practice

Open an invitation in a private browser window with no account. Verify the venue is hidden, then opt in and refresh. Regenerate the link and refresh the original tab. Expect “Link unavailable”. Preview the replacement and archive the event. Try both links again. Finally, republish and verify that sharing still requires a new link.

## Part 5 · Private photos

Guest metadata deliberately excludes photo IDs, counts, storage credentials, media URLs and gallery access.

## Part 7 · Guest continuation

A valid invitation may start a temporary guest session. Only a locally enabled demo event can offer [synthetic discovery](photo-discovery.md). An invitation does not establish permission to access images.
