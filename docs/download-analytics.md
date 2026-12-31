# Event download reports and permissions

```mermaid
flowchart LR
  O[Organiser session] --> E[Express owner check]
  E -->|PATCH booleans| S[Event settings]
  E -->|GET UTC interval| A[DownloadActivity]
  A --> M[Match retained event rows]
  M --> G[Group by UTC day]
  G --> P[Sort and project counters]
  P --> T[Sum daily rows and calculate percentage]
  T --> O
  S --> D[WebP and ZIP permission checks]
```

## Contract

Use the authenticated organiser client with /api/v1/events/:eventId. The server looks up the event by ID and the session owner's ID together. A different owner sees the same 404 as a missing event. The guest API exposes only the effective switches for a valid visit.

- PATCH /download-settings accepts one or both strict booleans, for example `{"allowIndividualDownloads":false,"allowBulkDownloads":true}`. Send the regular JSON, origin and CSRF headers. Returns the current pair. Existing and new events allow both by default. Settings do not grant match access, hide previews or recall files. A ZIP checks permission before work, before sending each entry and before finalising. An in-flight response may already have sent bytes.
- GET /download-analytics?range=today or ?range=week (default) uses UTC calendar days including today. For a custom range use ?from=2030-01-05&to=2030-01-06 with actual retained dates, both inclusive. Invalid dates, future days, reversed dates and wholly expired start days return 400. Results are clipped to the rolling retention cutoff and current instant. The data object includes from, until (exclusive), earliest, today, settings, totals and daily. The first day may be partial.

## How the pipeline works

An aggregation pipeline processes records in stages inside MongoDB 8. First $match restricts the indexed event and start interval and excludes expired rows. Then $dateTrunc assigns each start to midnight UTC and $group adds counts. $sort orders days. $project drops internal keys. Only days with transfers are returned. Node adds these bounded daily counters without reading individual activity documents.

- accepted includes all retained starts, even ongoing requests. individual and zip split accepted by format. Denied and rate-limited requests are excluded.
- completed, failed and interrupted count terminal states. percent is completed divided by accepted times 100, rounded to one decimal, zero for no requests.
- requested sums selected photos across accepted requests. delivered sums only finished selections. bytes sums only complete response bodies, including ZIP framing.
- One finished five-photo ZIP and one interrupted WebP give two requests, six photos requested, five delivered and 50% completion.

These are mutable operational totals. Tracking failures, clearing, withdrawal, session erasure, event deletion and expiry can reduce them. There is no permanent analytics collection. Counts in small groups can suggest someone's activity. Only the owner gets totals and UTC days. No per-guest breakdowns, identity fields, match lists or sub-day drilldowns are available.

## Exercise

Use the [run guide](../run.md) and a fresh fictional demo. Open DevTools Network, filter for history, request one WebP and one ZIP of three illustrations, then refresh the report. Expect two completed transfers and four photos. Disable only ZIP and refresh the gallery. Confirm previews and individual downloads still work. Re-enable ZIP and repeat it. Expect a new ID and one additional transfer. Remove the repeat and refresh counts.

In mongosh connected to the disposable demo database, use read-only commands with your fictional event ID. Avoid printing session records.

```js
db.downloadactivities.getIndexes()
db.downloadactivities.aggregate([
  { $match: { eventId: ObjectId("000000000000000000000001"), expiresAt: { $gt: new Date() } } },
  { $group: { _id: "$status", requests: { $sum: 1 }, photos: { $sum: "$deliveredPhotoCount" } } }
])
```

Clear history and rerun. The totals fall while files on your device remain. Run npm.cmd --prefix backend run test:integration with Docker available to exercise database isolation and counting. See [history](download-history.md) for TTL and failure semantics.
