# Guest privacy and retention

## Part 9.3 · Guest downloads

Temporary [download history](download-history.md) uses a separate seven-day default TTL. Expired sessions lose history access. Withdrawal, erasure, clearing and event deletion remove associated rows and reduce aggregate totals. Ending access cannot recall saved files.

The local demonstration collects no guest name, email, phone number, camera input or biometric information. It uses fictional profiles. The raw session cookie stays in the browser and is never part of a JSON response. Keep invitation URLs and application environment files private.

| Data | Retention and removal |
| --- | --- |
| Guest session, invitation version, cookie digest and access timestamps | Fixed lifetime of 60 minutes by default. GUEST_SESSION_MINUTES accepts 1–1440. The original invitation deadline can shorten it. Revocation blocks access earlier. |
| Current consent notice, decision and timestamps | Embedded in the session. Replaced on a new decision. A changed notice or elapsed deadline invalidates permission. |
| Discovery request and matches | Inherit the consent deadline. Cleared on withdrawal, data deletion or logout. Reported and removed matches are immediately unavailable. |
| Aggregate activity | Computed from retained session documents. The organiser sees no guest identifiers. Session counts include ended sessions until expiry. Deletion removes the session's contributions. |
| Queue job | Contains only the request key. Removed at terminal status. Cancellation is best effort. Stale queued work has no authority to recreate a session. |
| Synthetic scene definitions | Shared fixed code with no guest information. No guest copies are saved to SeaweedFS. |

A MongoDB [TTL index](https://www.mongodb.com/docs/manual/core/index-ttl/) is a background cleanup rule. With expireAfterSeconds set to zero it uses each document's expiresAt. Removal can happen later than the deadline. Express and the worker check timestamps during use regardless of database cleanup timing. The shared document holds all session-specific results, so automatic deletion removes them together.

## Guest controls

- **Decline** leaves discovery unavailable. The event team can provide manual assistance.
- **Withdraw participation** records withdrawal, closes gallery access and clears discovery results while keeping the decision until expiry.
- **Delete my demo data** immediately removes the current session document, clears the cookie and requests queue cancellation. Do this before ending the session if you want immediate deletion.
- **End guest session** revokes the cookie, clears results and keeps the revoked record until expiry. There is no email or account for later guest lookup.

A link rotation or archive prevents protected access even before the retained records expire. Existing downloaded pixels, screenshots and browser history are outside server control. Deleting guest data never deletes an organiser event or photograph.

## Organiser reporting

Guest activity shows sessions created and active, current accepted, declined and withdrawn decisions, completed and failed requests, and incorrect match reports. Counts are scoped to the authenticated owner's selected event and the unexpired retention window. They describe sessions, not unique visitors or all-time totals. An old invitation's sessions are excluded from active counts.

**Exercise** Note the activity totals before and after deleting a synthetic session. Then end another session without deleting it and compare the active and retained counts.
