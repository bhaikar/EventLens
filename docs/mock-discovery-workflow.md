# Inside simulated discovery

```mermaid
flowchart LR
  Portal --> Express --> MongoDB
  Express -->|request key only| BullMQ
  BullMQ --> Worker
  Worker --> Local[Local lookup]
  Worker -->|optional authenticated HTTP| Python[FastAPI lookup]
  Worker -->|guarded completion| MongoDB
  Express -->|authorised synthetic WebP| Portal
```

The organiser creates a demo event, publishes it and enables an invitation. A normal event never unlocks the catalog. The guest accepts the current notice in an event-scoped session. The request stays in MongoDB while BullMQ coordinates delivery.

```mermaid
sequenceDiagram
  participant G as Guest
  participant E as Express
  participant M as MongoDB
  participant Q as BullMQ
  participant W as Worker
  participant P as Selected mock
  G->>E: Valid invitation, participation and Leo
  E->>M: Conditionally save Pending request
  E->>Q: Dispatch opaque key
  Q->>W: Deliver key
  W->>M: Claim and check consent, event and invitation
  W->>P: Synthetic contract
  P-->>W: mint, azure, dawn
  W->>M: Recheck and conditionally publish
  G->>E: Check status and open gallery
  E->>M: Verify guest, consent and match
  E-->>G: Render local posters
```

The claim number changes on redelivery. A late worker cannot overwrite the winning claim. Withdrawal removes the embedded request and matches. Cancellation changes its state. Neither operation depends on an in-flight HTTP call finishing. Python stores no results. Even a valid reply cannot independently grant access.

**Try it** Follow the [demo setup](guest-portal.md) with [either mode](ai-provider-integration.md). Choose Leo, refresh while waiting, then open three scenes. Withdraw and confirm access ends. Start a fresh session with Noor and expect a completed empty collection. Compare Mira's six scenes. Check desktop and 390 and 360 pixel layouts. No confidence scores or percentages are estimated.
