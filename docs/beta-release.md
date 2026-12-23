# Pen-Fight Beta 1.4 — release candidate checklist

Target only the Worker `pen-fight` and branch `feature/private-rooms-alpha-01`. Do not merge to main or change production `pentemon` for this candidate. This combines Beta 1.0 protocol/CPU/presentation hardening with the release-candidate checks. No catalogue, physics, monetization, account or matchmaking changes.

## Automated gates

- GitHub Actions model regression: all ordinary Node test entry points, including protocol, room/match, powers, presentation, controller, animations, and the new interleaved-room smoke test. The smoke test measures serialized snapshot and room sizes; it is not a real network or billed CPU load test.
- Browser regression: existing local Chromium menu, interaction, feedback and simulation suites. These do not establish real online visual parity.
- Both jobs must pass on the exact candidate SHA. No automatic merge or production deployment.

## Staging acceptance (record device, browser, SHA and observed result)

- Create and join with two distinct browser profiles, then 8 humans plus 4 spectators; confirm role restrictions and full-room responses.
- Verify all 30 powers and 16 traits in the staging Testing Lab and regular matches; include Round 1 protection, Round 2 unlocking, Melter, Puppet Strings, hidden/returning pens, resurrection, cap removal, round transitions and victory.
- Test Android Chrome, iOS Safari, desktop Chromium and Firefox; portrait/landscape, touch cancellation, placement/rotation, power targeting, reduced motion, sounds, cinematics and rematches.
- Interrupt the connection mid-clip and during a reaction, resume before grace expiry, then test expired reservations and CPU takeover. Never permit an offline, stale or spectator command.
- Run 2, 4 and 8-player matches with spectators; observe browser FPS, payload sizes, WebSocket close/error rate, Cloudflare Worker CPU and Durable Object storage/alarms in the dashboard. Investigate every stall or match fault; verify resources remain within the intended plan.
- Confirm staging deployment SHA, and independently confirm production remains unchanged. Ensure the lab flag is disabled on any eventual production rollout.

## Rollout and rollback

Only after both automated and manual gates pass, prepare a reviewed release PR targeting main; separately review the Worker name, production migration, static asset exclusions, lab flag and production deployment configuration. Preserve the previously working deployment/version for rollback. Never treat this document or a successful source push as certification of a live deployment.

## Beta 1.4 acceptance additions

- Leave a connected human idle for longer than 90 seconds during placement and aiming; no countdown, takeover or resync storm. Verify disconnected seats still advance and reconnect clears takeover when applicable. Room lifetime remains one hour.
- Test the same match using clients with and without the optional replay capability. Compare reconstructed replay poses and board digests. Exercise reconnect and full snapshot recovery. Compression is lossless and is used only when smaller.
- Record at least 30 flick response samples on each tested network, cold and warm cache, median and p95; record device/browser, reduced motion, frame times and prediction offsets. Record actual WebSocket bytes and Cloudflare resource usage, not merely estimated payload size. Investigate freezes or visible discontinuities.
- Review every CI suite result, including unlimited-turn fixtures and codec tests. Do not claim a stable release until the exact staging commit and real-device tests are verified.

## Production promotion record — v1.0

On 2026-12-23 the owner requested promotion to main. Beta 1.4 commit `68f40fea04030b80de4ad92f3c156086c8dde42a` passed both jobs in GitHub Actions run 51282232753. Main is configured for `pentemon`, with lab disabled, production rate-limit IDs and independent durable room storage. Beta remains on its separate branch and Worker. The production commit adds its own CI configuration checks. This is source promotion, not certification that Cloudflare has deployed or that manual staging acceptance and real usage benchmarks have passed. Previous main SHA: `fb2bb1d826f722daa596f8660010960a92e0ea53`.

## v2.4.1 public promotion
Owner requested public promotion. Exact beta commit 8b3fa9bc2195e59b589dd0ca21997407ff474d95 passed model and browser checks in run 51412925960. Production keeps its original Worker configuration, separate room state and disabled lab. Production-only CI and live authenticated checks remain separate gates. Previous main commit b9e7af7b37fca820c8bd7a230054fdfa7b51421e is the rollback point. Production SUPABASE_SECRET_KEY must be configured independently; never store credentials in source.
