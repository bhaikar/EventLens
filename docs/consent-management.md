# Participation and consent

Consent here covers one fictional demonstration. The purpose is simulated-photo-discovery and the initial version is demo-1. The guest always makes an explicit decision. There is no preselected consent checkbox. A fictional profile choice is separate from permission.

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Declined
  Pending --> Accepted
  Declined --> Accepted: explicit new choice
  Accepted --> Withdrawn: revoke and clear
  Withdrawn --> Accepted: explicit new choice
  Accepted --> Pending: version or purpose changed
  Accepted --> Expired: deadline reached
  Declined --> Expired
  Withdrawn --> Expired
```

The guest can read the notice before taking part. It describes the temporary cookie, stored fields, fictional choices, report counts, expiry and deletion options. For manual help, use the event desk or original invitation channel with the activity, time and location. No selfie is needed.

The [notice configuration](../backend/src/config/guest.ts) identifies the version and purpose on both API and worker. A decision must include the version the guest saw. An old version or purpose fails the permission check. The UI shows Pending again. A fresh decision clears the previous request and creates a new embedded consent record. Expiration is evaluated from timestamps. The session itself has a fixed upper time limit.

Withdrawal writes Withdrawn, records withdrawnAt and removes the request and all matches atomically. The queue is asked to remove outstanding work. An already running consumer cannot commit its old request after withdrawal. Declining or withdrawing leaves privacy controls available while the session and invitation are valid. Explicit data deletion removes the whole session document. See [retention and deletion](privacy-and-retention.md).

**Boundary for future work** A participant in this demo has never agreed to biometric processing. Any different purpose requires a separate design, review and permission. Never import this acceptance as future consent.

**Exercise** Run the guest integration suite and inspect the worker race test. It deliberately waits inside a fake provider, withdraws first and then releases the worker. Locate the update condition that rejects stale results.
