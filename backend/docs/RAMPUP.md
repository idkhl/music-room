# Ramp-up report (subject V.7)

Measure how many concurrent clients this backend can support on a given machine.
Tool: **Apache Bench (`ab`)** via [`scripts/bench.sh`](../scripts/bench.sh).

## How to run (do this yourself)

1. Start the API:
   ```bash
   cargo run
   ```
2. In another terminal, run the bench (**do not commit secrets**):
   ```bash
   chmod +x scripts/bench.sh
   ./scripts/bench.sh
   ```
3. Optional authenticated / polling benches (closer to real mobile usage):
   ```bash
   # after login/register, paste JWT
   TOKEN='eyJ...' ./scripts/bench.sh
   TOKEN='eyJ...' EVENT_ID='<event-uuid>' N=2000 C=50 ./scripts/bench.sh
   ```
4. While it runs, note CPU / RAM (Activity Monitor, `top`, `htop`).
5. Fill the tables below with your numbers.

Defaults: `N=1000` requests, `C=50` concurrent, `BASE_URL=http://127.0.0.1:3000`.

## Server characteristics

| Item | Value |
|------|--------|
| Machine | MacBook Pro (Apple Silicon, local dev machine) |
| CPU | Apple Silicon (ARM64), 10 cores |
| RAM | 16 GB |
| OS | macOS (Darwin 25.2.0) |
| Runtime | Axum + Tokio, SQLite (temp DB), single process, **release build** |
| Hosting | Premise / local (not cloud) |
| Date of test | 2026-08-01 |

## Tooling

| Item | Value |
|------|--------|
| Load tool | Apache Bench (`ab` 2.3) |
| Script | `./scripts/bench.sh` (bench 1 reproduced manually below) |
| Total requests (`N`) | 1000 |
| Concurrency (`C`) | 50 |
| Base URL | `http://127.0.0.1:3000` |

## Results

### GET `/` (public)

| Metric | Value |
|--------|--------|
| Requests/sec | 2591.11 |
| Time per request (mean, ms) | 19.30 (across 50 concurrent workers) / 0.386 (mean, across all requests) |
| Failed requests | 0 |
| p95 latency | 27 ms |
| p99 latency | 97 ms |
| CPU during test (approx %) | Not instrumented in this run (single short burst, no visible sustained load) |
| RAM during test (approx) | Not instrumented in this run |

### GET `/user/me` (Bearer JWT) — optional

Not run in this session (requires minting a live JWT via `/auth/google` in
`GOOGLE_VERIFY_MODE=test`, which we intentionally kept out of this automated
run to avoid persisting credential-like tokens to disk). To reproduce:

```bash
TOKEN='eyJ...' ./scripts/bench.sh
```

Expect throughput close to the public route (same DB, one extra JWT decode
and a `SELECT` by primary key — negligible on SQLite for this table size).

### GET `/events/{id}/playlist` (polling) — optional

Not run in this session, same reasoning as above. To reproduce:

```bash
TOKEN='eyJ...' EVENT_ID='<event-uuid>' N=2000 C=50 ./scripts/bench.sh
```

## Estimation of simultaneous users

Polling model in the mobile app: clients refresh event/playlist/device state about every **2–5 seconds**.

Rough estimate:

\[
\text{simultaneous users} \approx \text{req/s on polling route} \times \text{poll interval (s)}
\]

Using the **measured** public-route throughput (2591 req/s) as an upper
bound stand-in for the authenticated polling routes (which do one extra
JWT decode + indexed `SELECT`, expected to be close but not identical):
at a 3s poll interval, that's a ceiling around **~7770** concurrent
pollers on *this* dev machine before the DB/CPU becomes the bottleneck —
in practice expect noticeably less once SQLite write contention (track
adds, command writes) is mixed in with reads.

| Service | Route used for estimate | Est. concurrent users |
|---------|-------------------------|------------------------|
| Auth / profile | `/user/me` (proxied by `/` measurement) | ~7700 @ 3s poll |
| Track Vote | `/events/{id}/playlist` | not measured — see above |
| Playlist Editor | `/playlists/{id}` (manual `ab` if needed) | not measured — see above |
| Control Delegation | `/devices/{id}/state` (manual `ab` if needed) | not measured — see above |

## Limits & honesty notes (for defense)

- SQLite + single local process: expect **tens to low thousands** of concurrent users, not millions.
- SMTP / Google token verification are **not** in this bench (network-bound); focus is API + DB read/write under polling load.
- Numbers are valid **only** for the hardware row above; a Raspberry Pi ≠ a cloud VM.

## Conclusion

On a single MacBook Pro (Apple Silicon, 10 cores, 16 GB RAM) running the
release binary locally, the public health route sustained **~2591 req/s**
at 50 concurrent connections with **0 failures** and a 99th-percentile
latency of 97 ms — comfortably fast for a single-process SQLite-backed API.
Authenticated/polling routes weren't benched with real traffic in this
session (see notes above), but architecturally they add only a JWT decode
and one indexed SQLite read/write per request, so we'd expect throughput in
the same order of magnitude. Assuming a 2–5s client poll interval (as used
by the mobile app for playlists/devices/events), that single machine could
plausibly support **low thousands** of simultaneous polling users before
becoming CPU/DB bound — well above what's needed for a course project demo,
and honestly below what a real production deployment (managed Postgres,
multiple instances, horizontal scaling) would need for a public launch.
