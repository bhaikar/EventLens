# Part 2 · Configuration

[env.ts](env.ts) validates origin, port and a required MongoDB URI. [database.ts](database.ts) connects to eventlens, pings the database and disconnects. Never print the connection URI or raw driver errors. Test invalid settings and database outages when changing this folder.

## Part 3 · Accounts

[session.ts](session.ts) warms the MongoDB indexes on open, reuses the Mongoose client for connect-mongo and enforces a fixed session lifetime. Fail closed if the store is unavailable.

## Part 4 · Events

env.ts validates the invitation origin. session.ts prepares account, session and event indexes together. Preserve the original session secret and database volume.

## Part 5 · Private photos

Validate storage settings without logging inputs. Prepare Photo indexes before accepting private requests. Keep credentials out of the client.

## Part 6 · Background processing

redis.ts validates queue settings. Producers have bounded commands and workers reconnect. Never log credentials or publish the Redis port.

## Part 7 · Guest portal

guest.ts controls the development-only switch, session lifetime and purpose-specific notice. Build the GuestSession TTL and request indexes with the other application indexes.

## Part 9.3

Initialise activity indexes including TTL alongside guest sessions. Keep MongoDB credentials private.
