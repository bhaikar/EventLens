# MongoDB and persistence

## Part 9.3 · Guest downloads

The [downloadactivities collection](download-history.md) uses an absolute TTL index, unique transfer UUID, scoped history cursor and event/time indexes. Both Event.allowIndividualDownloads and Event.allowBulkDownloads default to true without a backfill. [Daily analytics](download-analytics.md) use MongoDB 8 aggregation directly on retained rows.

A MongoDB database holds collections. Collections hold documents with named fields, stored in BSON, a binary representation that supports types such as dates. A fictional connectivity marker could look like this.

```json
{ "_id": "demo-marker", "purpose": "restart check" }
```

Mongoose is the object document mapper. It manages the connection and defines how documents are validated and queried. The API selects `eventlens`. Health checks use a real ping. The application uses four collections.

| Collection | Stored fields and indexes |
| --- | --- |
| users | MongoDB ObjectId _id, fullName, normalised unique indexed email, passwordHash, role (organiser), isActive, createdAt, updatedAt and lastLoginAt. The last login is empty before the first successful sign-in. |
| photos | Owner and event references, private object keys, checksum, dimensions, byte counts, states, cleanup flags and timestamps. See [photo management](photo-management.md). |
| events | ObjectId _id, immutable ownerId reference, details, lifecycle, private sharing settings, optional unique nonce and timestamps. See the [schema and index diagram](event-ownership.md). |
| sessions | Session ID as _id, serialised cookie settings, userId and absolute expiresAt inside session, plus an expires date with a TTL index. The store may also record lastModified. |

The models and connect-mongo share one MongoDB client. Session setup creates the email, session expiry and event indexes. The unique index resolves concurrent duplicate registrations. API responses contain an explicit list of public fields. A profile edit uses the current session's account ID. It cannot select someone else's record.

The optional exercise below uses a separate checks collection. Never copy or share session records or password hashes.

## Where the data lives

The official MongoDB image stores database files in `/data/db`. Compose mounts the project-scoped named volume `mongo_data` there. Docker manages this storage independently of the running container. Stopping or restarting the service keeps the files. Never use volume deletion or pruning commands for this exercise.

The default connection inside Compose is `mongodb://mongo:27017/eventlens`. A host process uses `mongodb://127.0.0.1:27017/eventlens` with a local database or the explicit loopback override described in [development](development.md). The Compose database has no credentials and is intended only for isolated local development. Keep its port private by default.

For a future managed connection, supply a private `mongodb+srv://` URI through the backend environment. The Mongoose connection explicitly selects `eventlens`. Never add credentials to examples, source or logs. No hosted database is needed here.

## Optional restart exercise

Run these commands in PowerShell from the root while the standard Compose services are up. The test creates only a uniquely named fictional marker in the `checks` collection. Keep the same terminal open to retain its ID.

```powershell
$id = [guid]::NewGuid().ToString()
docker compose exec -T mongo mongosh eventlens --quiet --eval "db.checks.insertOne({_id:'$id',purpose:'restart check'})"
docker compose restart mongo
docker compose up -d --wait mongo
docker compose exec -T mongo mongosh eventlens --quiet --eval "db.checks.findOne({_id:'$id'})"
docker compose exec -T mongo mongosh eventlens --quiet --eval "db.checks.deleteOne({_id:'$id',purpose:'restart check'})"
```

The lookup should return the same ID. The final command removes only that exercise marker. An API ping proves the server answered. Reading back the marker verifies persistence across the restart. Organiser events persist in MongoDB. Only the root demo keeps events in the browser.

## Part 6 · Processing records

MongoDB remains authoritative for sessions and [photo state](asynchronous-processing.md). A compound Photo index supports reconciliation by upload and processing states, deletion flag, pending dispatch and creation time. A per-version conditional update claims work without a replica-set transaction. See [recovery](failure-recovery.md).

## Part 7 · Guest data

The [session schema](guest-sessions.md) embeds a bounded list of synthetic matches and current consent. A TTL index removes the whole document. Recheck the deadline in every protected request.
