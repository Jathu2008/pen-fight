# Pentemon · Afterglow

Run `python3 build.py` with esbuild on PATH to create the offline edition in release/. [Play Pentemon](https://pentemon.myuranjathu.workers.dev/).

## Hosting

Production is hosted on [Cloudflare Workers](https://pentemon.myuranjathu.workers.dev/) using `wrangler.jsonc` and `.assetsignore`. GitHub remains the source repository; the `main` branch is connected to Cloudflare for production deployment. No frontend build command is required; deploy using `npx wrangler deploy`.

The [legacy GitHub Pages address](https://jathu2008.github.io/pen-fight/) redirects to Cloudflare using a hostname-specific client-side redirect. Local development and the offline edition are unaffected. Browser settings are origin-specific and do not migrate automatically.

## v2.0 Beta accounts

The development branch supports optional Google sign-in and local guest play, private player profiles, settings sync and explicit solo-setup saves. Production is unchanged. See [account setup](docs/accounts.md) for deployment and verification details.

## Play

- **Single Player** starts an eight-pen match against seven CPUs. Choose a pen, edition, power, desk and difficulty. CPU personalities are optional.
- **Practice Mode** starts in round two with four pens under your control. Pick any power for P1 to reset the drill. Pass advances one move. Try reactive powers by taking the other pens’ turns. The practice desk stays full size.
- **How to Play** includes a flick drill, pen and power previews, a range slider and rule checks. Bring your picks into setup or practice.
- **Settings** saves theme, graphics, reduced motion, sound and volume on this device. In a match, opening Settings pauses play.
- **Multiplayer** opens Private Rooms Alpha 0.1 on the development Worker. Create and join live guest lobbies and play physics-only online matches in Alpha 0.3.

Run `python tests/menu.py` to exercise these routes.

## Balance update

Read the [30-power guide](docs/powers.md), [eight-player balance results](docs/balance.md), [matchup counts](docs/matchups.csv) and [CPU measurements](docs/performance.md).

Round 1 is for positioning. A player who knocks a rival off in this round is eliminated in their place. All active powers, automatic powers and intrinsic traits unlock in Round 2. Eliminations during one action resolve together. If nobody survives, the credited final attacker can still win.

Areas use both endpoints of the casting pen. Contact with either disk, including exact tangency, counts once. Opponents do not see an aiming preview. The original caster sees the resolved area. Each power has an [illustrated sequence](src/render/ultimates) and a [synthesized sound](src/audio/powers.js). These share the guide and match renderers.

Dimension Break needs at least three other surviving pens. Invisible survivors count. This rule also applies to stolen charges and echoes. Recovery friction only applies to external motion. Death Penalty, Rebirth Debuff and ordinary Penalty are separate. The launch engine enforces permanent strength limits after boosts.

## Run locally

From the repository root, run the following command and open [localhost:8000](http://localhost:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

The browser loads native JavaScript modules over HTTP. Opening index.html directly as a local file can block imports. The game needs no package installation, bundler or external asset host.

## Where to edit

| Change | Start here | Also check |
| --- | --- | --- |
| Names, shapes and traits | [Pen catalogue](src/data/pens.js) | [Pen rendering](src/render/pens.js), [friction](src/physics/friction.js), [collisions](src/physics/collisions.js) and [motion](src/physics/motion.js) |
| Abilities and descriptions | [Definitions](src/abilities/definitions.js) and [command engine](src/abilities/engine.js) | [CPU decisions](src/ai/abilities.js), [icons](src/ui/icons.js), [effects](src/render/effects.js) and [guide](src/ui/guide.js) |
| Table size and materials | [Desk profiles](src/data/desks.js) | [Terrain generation](src/physics/terrain.js) and [desk artwork](src/render/desk.js) |
| CPU personalities and shot selection | [Personality profiles](src/data/personalities.js) | [Strategy](src/ai/strategy.js) |
| Turns, scoring and endgame | [Match rules](src/game/match.js) | [Placement](src/game/placement.js), [roster](src/game/roster.js) and [simulation loop](src/game/loop.js) |
| Pen mass, overhang and contact | [Body properties](src/physics/body.js) | [Geometry](src/physics/geometry.js) and [solver](src/physics/kernel.js) |
| Quality and replay | [Viewport](src/render/viewport.js) and [replay](src/game/replay.js) | [Scene](src/render/scene.js) |
| Player controls and menus | [Input](src/ui/input.js), [setup](src/ui/setup.js) and [lobby](src/ui/lobby.js) | [HUD](src/ui/hud.js), [player colours](src/data/players.js) and [sound](src/audio.js) |
| Layout and styling | [HTML](index.html) and [styles](styles/) | Preserve stylesheet order. Theme and responsive rules override the base layout. |

## How the game starts

[main.js](src/main.js) connects browser events and opens the home screen. [runtime.js](src/runtime.js) holds configuration, the simulation clock, the current match and the viewport. Each restart replaces game.state. Read it when handling an action instead of saving a reference across restarts.

The loop advances at 120 simulation steps per second. Desk coordinates are millimetres. Velocities use millimetres per 1/60 second, so each fixed step integrates half that interval. Rendering and replays use a separate visual timeline. Keep gameplay randomness separate from decorative randomness.

The game and rendering modules share some circular imports. Keep cross-module calls inside functions invoked after startup. The catalogues in src/data are independent of the DOM. When adding a model or power, keep its key consistent across rules, setup, AI and tutorial descriptions.

## Regression checks

Use Python 3 with Playwright. The test starts its own temporary local server.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/check.py
```

To use an existing Chromium installation, set CHROMIUM_PATH to its executable. The test exercises the guide, touch placement, setup, one seeded CPU match per desk, replay and restart. [simulation.js](tests/simulation.js) runs the actual game loop with a fixed seed and a step limit. CPU delays are skipped during these checks.

## Controls

During a turn, the slider between Flick and Relocate scales drag distance from 10% to 100%. Mouse drags start at three screen pixels. Touch starts with a safe ring around the finger. Drag beyond 34 CSS pixels to arm a shot. The first 28 pixels do not add force, so the sensitivity slider still supports gentle shots. Return within 28 pixels and lift when “Release to cancel” appears, or tap the desk with a second finger. The scaled impulse must reach 1% of a full pull. Aim from the barrel centre to minimize spin. The force readout gains a decimal place at reduced sensitivity.

Tap to place or hold a rotation button to turn continuously. Twist two fingers around the pen to rotate without shifting its original position. Free mode uses one-degree input and 15° button taps. The alternative snap intervals are 5°, 15°, 30° and 45°. Placement, relocation and return use the same editor. Select any roster chip for a live status summary. Match time continues during inspection.

## Rules and privacy

Each definition in src/abilities/definitions.js declares the activation, targeting, range, duration, charge limit, status, turn effects, stacking, responses, CPU policy, command shape, audiovisual identity and transition. The engine receives a trusted match state, command and authenticated seat. Commands contain a revision, inventory slot, area choice, target IDs and proposed moves. Tests reject forged effects, malformed moves, stale revisions and wrong seats. The host must still authenticate seats, isolate matches and serialize commands if multiplayer is introduced. No online server ships here.

The authoritative transition mutates the supplied state after validation and returns events for resolution. The match controller handles the turn, revive and elimination rules. Fixed simulation time controls deadlines. Animations, sound and replay are consumers. Match setup is randomized. From the same initialized match, identical timed inputs use a reproducible gameplay stream. CPU planning uses a separate estimate stream. CPU snapshot fields are whitelisted. The HUD and planner can use assigned powers, visible statuses and vault counts. Away pens contribute a count. The planner receives no away coordinates, rival vault contents, private choices or future rolls. It computes its own attack area from public geometry and estimates opponents’ lingering fields. Local browser code cannot enforce secrecy against someone inspecting the game source.

## Pen collection

All 16 pens and their Standard, Epic and Mythic editions are unlocked in Single Player. CPU editions are drawn at match setup. The [catalogue](src/data/pens.js) defines passive descriptions and tips. [Model profiles and runes](src/render/models.js) and [Mythic sequences](src/render/mythic.js) are visual only. Mythic introductions play on placement. The final survivor or credited final attacker determines the victory effect. Reduced motion suppresses both sequences.

Use `node tests/parity.mjs` to compare capped and uncapped models, their three editions and individual passive triggers. Launch boosts use the strongest available multiplier and respect existing power limits. Requiem measures closing speed at contact in mm per 1/60 second. The temporary balance values are gameplay choices.

## Temporary physics

All 16 pens start at 10 g, 145 mm long, 10 mm wide. For contact with another pen, the temporary shape is a capsule. The bearing surface is a narrow flat strip between rounded ends, 22% of barrel width while capped and 7% when uncapped. Losing the end removes 18% of mass and 12 mm of length. The lost mass was centred 46 mm from the initial mass centre. The graphics include retracted designs that use the same detachable-end rule for parity.

The solver clips the oriented strip to the current rectangular desk. It checks the centre-of-mass projection against the convex support polygon. A separating edge or corner supplies the pivot. Pitch evolves from the normal contact velocity including yaw, the projected moment of inertia and gravity acting through the changing lever arm. The pen can regain support. Loss of all contact or the mass centre dropping below the pivot ends support. This is a reduced rigid-body model with planar collisions and one tipping axis with simplified 3D contact. A fall uses the final velocity and spin and projects gravity downward on screen. The winner is decided before disappearance.

The desk contracts from 1440 × 900 to 800 × 500 mm after a resolved action leaves two or three survivors. Positions remap proportionally. Overlaps are resolved against the new footprint. All 12 selectable themes use one uniform sliding coefficient of 0.23. Desk art has no physical effects. Pen traits and cap state still matter. Future environment parameters belong in src/physics/terrain.js and src/data/desks.js.

## CPU and performance

Medium is the default. The internal identifiers preserve the original upper three planners.

| Menu | Identifier | Shot candidates | Reply depth | Reply branches | Lava escape candidates |
|---|---|---:|---:|---:|---:|
| Easy | hard | 7 | 1 | 1 | 16 |
| Medium | expert | 10 | 2 | 1 | 32 |
| Hard | grandmaster | 13 | 2 | 2 | 64 |

A worker evaluates a bounded set of shots, relocations and abilities. It can also test Blackhole destinations with the collision solver. The same fixed 120 Hz solver evaluates up to 180 ticks per trajectory, or 240 with a frictionless field. The 16 personalities use a 64-event public history. The planner samples aim uncertainty, counts vulnerable rivals and rescue charges, weighs the next player’s reply and checks retaliation risk. Puppet Strings compares legal directions after commitment. Melter escape attempts start two seconds into the three-second deadline. Hard also searches a finite grid if nearby escape candidates fail.

The main thread checks the turn and revision before acting. A failed worker or a 2.5-second timeout selects a smaller search. Economy mode reduces the number of candidates and visual detail. Physics precision stays fixed.

## Theme and service boundary

Setup → Options → Theme applies immediately. System follows the OS, including changes during a match. The initial document resolves the local preference before style paint. Tokens live in styles/tactics.css. Use the same surface, text, secondary, border, action, focus and warning tokens for future screens.

The project has no account backend or profile screens. The optional preference adapter is tested with a mock. A signed-in host may supply window.PFAccount before initialization or call window.PenFightPreferences.connect(adapter) at sign-in. Provide user-scoped async read() returning an object with a theme property, async write({theme}) for a partial update and an optional onError callback. Pass null on logout. Only the theme is synchronized. Local play requires no account or credentials.

## Verification

Use Node 24, Python 3, Playwright Chromium and esbuild on the PATH for the offline edition. The site itself uses native modules.

```sh
set -e
for test in tests/*.mjs; do
  case "$test" in *balance.mjs|*rate.mjs|*benchmark.mjs) continue ;; esac
  node "$test"
done
python3 build.py
python3 tests/menu.py
python3 tests/interaction.py
python3 tests/feedback.py
python3 tests/check.py
node tests/planner-benchmark.mjs
```

See the [balance report](docs/balance.md) for the seeded batch command. The shorter smoke harness runs with `node tests/balance.mjs 0 36 random`. The optional browser probes are `tests/benchmark.py` and `tests/motion_benchmark.py`.

The bundled [Montserrat font](assets/montserrat.woff2) and Open Props styles retain their licence notices in [vendor.css](styles/vendor.css).

## Private Rooms Alpha 0.1 (development branch only)

The separate Worker `pen-fight` uses the SQLite-backed GameRoom Durable Object, two Cloudflare edge rate-limit bindings and same-origin API routing. Production `main` must remain unchanged until staging verification. Do not point the existing production Worker build to this branch.

Deploy the staging branch to a separate Worker using `npx wrangler deploy` with the branch configuration. The first deployment provisions the SQLite namespace through migration `rooms-v1`. Static gameplay remains browser-local. Backend code is excluded from static assets.

Rooms contain at most eight guests, expire after one hour, and retain disconnected reservations for two minutes. Tokens are 256-bit random values, persisted only as hashes by the room server, and retained in browser sessionStorage. WebSocket authentication uses a session subprotocol, not a query string. Rate limits are per Cloudflare location and IP; distributed abuse is not fully prevented. There are no accounts, matchmaking or chat. Alpha 0.3 adds synchronized physics-only gameplay and pen selection.

Run `node tests/private-rooms.mjs` for room-model tests. Before merging, deploy staging and use two separate browser sessions to create/join, observe membership changes, reconnect and leave. Check invalid codes, capacity, rate limits, expiry, mobile layout, offline behavior, and all existing game modes. Do not merge before these checks pass. Production rollout requires deliberately changing the Worker name back to `pentemon` and applying the migration there.

## Private Rooms Alpha 0.2–0.3

The development Worker (`pen-fight`) supports two to eight guests; the server fills vacant seats with CPUs. Select a pen/edition, apply host desk and difficulty settings, ready up and start. The server owns the seed, placement, order, action sequence, collisions and elimination. It reuses the existing 120 Hz kernel with powers and intrinsic traits disabled in online matches. The online arena uses a compact independent renderer and simplified CPU targeting; it does not replace Single Player. Connected humans have no per-action deadline; CPUs use a scheduled alarm. Room expiry remains one hour. No late joins; disconnected seats are held for two minutes and then controlled by CPU. Match replay samples are bounded; physics is capped at 2400 ticks per action. Production `main` remains untouched. Test on staging before any merge.

The online match regression suite is `node tests/private-match.mjs` (Node 22+). It covers lobby authority, all player counts, ready/selection, stale actions, collisions, turn deadlines, CPU takeover, endgame contraction, round-one penalties and deterministic replay. The Alpha uses simplified online-only rules and cosmetics; it does not activate supernatural powers or passive traits. Mutual elimination is a draw in this version. Live two-browser testing is still required.

## Private Rooms Alpha 0.4–0.5 (experimental)

Host settings offer **Experimental powers and traits**. The default remains the tested physics-only mode. Powered matches use the original 30 definitions and shared collision kernel, server-controlled inventory, turn status handling, per-guest inventory snapshots and synchronized Melter (3 s) and Puppet Strings (10 s) reactions. The online arena reuses original pen models, desk artwork, sound and available cinematic scenes, but is still a separate interface. Drag from a pen and release to flick; tap a location for placement. Collaboration and Blackhole use coordinate fields. CPU planning is bounded and does not run the full single-player lookahead. Existing production remains unchanged. The powered adapter requires live acceptance and parity testing; do not merge to main.

Powered regression: `node tests/private-powers.mjs` exercises every original power, trait activation, private vaults, reactions, resurrection, Dimension Break's four-survivor threshold, forced Cataclysm, and seeded automated matches. Full browser rendering and real Cloudflare WebSocket verification are separate acceptance gates. Powered mode is opt-in and must not be treated as production-ready.

The UI displays an estimated reaction countdown from server time; only the Durable Object accepts or rejects deadlines. Refresh both clients to the same staging version before starting an experimental powered room. The initial three seeded powered smoke matches reached an end, but this is not statistical balance validation or a Cloudflare resource benchmark.

## Alpha 0.6 — unified gameplay presentation

Private rooms retain only creation/joining, readiness and match configuration. They mount the original model/edition/power picker and restore its local handlers when the lobby closes. Starting a match closes the room dialog without closing the socket and opens the original full-screen game canvas. `src/network/presentation.js` projects authenticated snapshots into the existing arena state shape; `src/network/controller.js` translates local presentation interactions into server commands. The shared render loop runs visual effects and network interpolation, never local authoritative physics or AI, while an online controller is present. The original placement, rotation, drag/touch, target and area selection, HUD, procedural audio, cinematic and victory components are reused. The server now accepts a validated lateral contact offset for original drag-to-flick spin; older clients remain compatible. Guest labels are rendered as plain text. Server deadlines remain authoritative. Host rematch returns the room to setup; non-hosts can leave from the result. Online historical replay remains disabled: only bounded current-action animation is available. Physics-only mode is preserved. This is a presentation integration, not proof of exact powered-match balance parity or full original CPU strategy; live desktop/mobile testing remains required.

## Alpha 0.7 — CPU recovery and Multiplayer Testing Lab

An automatic turn is transactional at the match-model boundary: failed/rejected tactical actions restore the last state and try a bounded fallback; if even recovery cannot advance, the match ends with an explicit fault rather than remaining on an expired turn. Alarms always schedule a future timestamp, retry invocations use the cheaper fallback, and active clients ask for an authenticated resync only if a turn or command has become overdue. Missing deadlines are repaired; disconnecting active humans are temporarily CPU-controlled and returning guests regain an untimed human turn. The local AI also has a failure-only emergency move guard. No power values were changed.

The solo Testing Lab is available only when `PENTEMON_LAB=enabled` **and** the WebSocket originates from `https://pen-fight.myuranjathu.workers.dev`. The Worker overwrites the internal lab authorization header; the Durable Object verifies the trusted attachment and the connected sole host for every `lab-*` command. Never enable the flag on production. Start a solo room and click **Start solo online Testing Lab**. The lab starts at Round 2 with eight pens, no manual-turn deadline, four layouts, original shared controls, all catalogue models/powers, per-seat legal position edits, manual CPU seats, single-step automatic action, forced original Pandora Cataclysm, reset and return to room. The duel preset has two survivors. Diagnostic display includes round-trip time, a public board checksum, snapshot payload size, automatic action/recovery counts and elapsed time (not billed CPU time). Simulated connection loss closes the actual socket; normal reconnect logic resumes the room. The lab is for reproducible scenarios, not competitive matches. Regular rooms retain the minimum two human players. Real Cloudflare CPU metrics are available in the dashboard, and live browser/Cloudflare verification remains required.

### Alpha 0.7.1 — presentation repair

Online clips use timestamped server samples, bounded interpolation, original collision sounds/sparks, shield feedback, timed power events, preserved cinematic state and delayed desk changes/victory presentation. The room menu now lives in the header rather than on top of the arena. Shared mobile controls use compact layouts while retaining full rotation, flick sensitivity, inspection and power interaction. No numerical ability definitions changed. Real-device rendering and frame pacing remain acceptance checks.

## Alpha 0.8 — presentation stability

Action receipts carry the authoritative action sequence, motion samples carry teleport epochs, fall velocity is retained independently of gameplay, and CPU scheduling reserves time for late cinematics. Stale snapshots are ignored, an acknowledgement cannot erase a queued clip, and reactions always take priority. Mobile layout reserves measured dock space, trims overlapping labels, keeps full inspection and exposes horizontal vault controls. Render and controller tests do not replace real browser verification. Numerical power/trait definitions are unchanged.

Regression entry points: `node tests/private-animation.mjs`, `node tests/private-controller.mjs`, `node tests/private-cinematics.mjs`. The cinematic audit executes all original power scenes with a validating Canvas port across both quality modes, orientations, timing samples, weak variants and public outcome branches. It does not verify pixels or device frame rates.

## Alpha 0.9 — private room polish

Private rooms support 2–8 participating humans (CPUs fill to eight pens) and up to four authenticated read-only spectators. Watch using the same room code; active normal matches permit spectator joins, not extra players. Non-host guests can switch roles in the lobby; spectators never get a pen, host privileges, or action authority. Testing Lab stays solo-only. Ready commits the current selection atomically. The host returns everyone to the lobby after a match; other players can request a rematch without leaving. Heartbeats while visible, handshake timeouts, bounded reconnect retries and reconnect-on-network-return protect sessions. The original two-minute disconnected-seat reservation and one-hour room lifetime remain unchanged. If the last participant leaves, the room closes. No new paid services or balance changes.

## Alpha 1.0 — powered multiplayer default

New private rooms enable powers and intrinsic traits automatically. The original Round 1 protection and Round 2 unlock still apply, as in Single Player. The host may explicitly select physics-only mode; saved explicit choices remain respected. A legacy room missing a mode defaults to powered for its next match; existing active matches keep their existing rules. Ready commits the current selection, changes to a ready player's selection unready that player, and the host cannot start with unapplied settings or unsaved local selection. The lobby shows the authoritative mode to all guests. Reconnecting seats are labeled accurately and spectator input is explicitly blocked at both presentation and server layers. Alpha 1.0 is a staging milestone, not a production launch; live browser tests and resource measurements are still required.

## Beta 1.0 — reliability and protocol hardening

Powered mode remains default with the original Round 2 unlock. The WebSocket validates command envelopes before dispatch, rejects malformed numbers and target shapes, and throttles repeated resync requests per socket. An overdue resync that advances the match uses its existing authoritative broadcast instead of sending a redundant full snapshot. A queued presentation no longer restores an offline session; same-sequence lobby updates preserve current animation and refresh takeover indicators. Invalid actions retain active effects when possible. CPU candidate angles and strengths use a fixed baseline and penalize protected Round 1 knockouts; existing online search and physics caps remain unchanged. Finished matches clear stale deadlines. Beta is deployed only from the development branch. Test with `node tests/private-protocol.mjs` and the existing regression suites. Live Cloudflare CPU billing, FPS and visual parity must be verified separately.

## Beta 1.1 — release candidate

The candidate adds a regression for reconnection during an outstanding Puppet Strings CPU redirect, model-level multi-room/spectator smoke checks, and separate model/browser CI gates. See [release checklist](docs/beta-release.md). Live deployment, device acceptance and Cloudflare usage remain unverified until recorded. No production merge or numerical balance changes.

## Beta 1.2 — input latency and browser resource caching

On the Beta origin, a versioned service worker warms public JS modules (including the CPU worker graph), styles and local artwork/fonts after first load. HTML is network-first; `/api/` and WebSocket traffic are never cached. Matching build clients use the local cache, unknown versions use ordinary HTTP caching, and cache failure is non-fatal. Bump the HTML `pf-build` marker and `service-worker.js` BUILD together for future releases. The first load still requires downloads; no offline multiplayer is implied. Common audio cues and powers are warmed in idle tasks, the hidden room list is no longer rebuilt per action, online motion interpolation samples once per display frame, and auto/low online graphics use lower pixel budgets. A valid locally submitted flick gives immediate audio and visual release feedback without speculative physics; the server receipt still determines motion and duplicate audio is suppressed. Testing Lab reports flick-response and server-command elapsed milliseconds (not billed CPU). The server retains 120 Hz physics and existing rules. Run `python tests/asset_cache.py` and the controller regression; measure real cold/warm load, release-to-receipt and frame time before release.

## Beta 1.3 — predictive multiplayer and delta transport

The Beta client prewarms one module worker and predicts at most 100 ms / 48 mm of local pen motion from public match data using the existing launch and friction functions. It stops before contact/edge uncertainty and never changes the authoritative board, determines a collision, or predicts a power result. Reduced motion and uncertain effects fall back to ordinary receipts. A matching server clip eases the presentation-only offset over 100 ms; rejection, reaction, disconnect and resync discard prediction. The optional `pentemon.delta.v1` WebSocket capability sends smaller viewer-specific room patches only when they beat the full snapshot. Old clients, reconnects, resyncs and Durable Object cold starts receive full snapshots. Revision gaps reconnect rather than applying stale data. CPU idle floor is 500 ms, with cinematic and motion deadlines retained. The cache version is bumped and the prediction worker is prewarmed. CI builds the offline edition before browser feedback checks. No power values or authoritative 120 Hz physics are changed. Real network, device and Cloudflare profiling remains a release gate.

## Beta 1.3.1 — unlimited human turns

Connected human players can place, aim, relocate and use normal powers without a turn deadline. Existing persisted human deadlines are cleared on load and cannot trigger an automatic move. Reconnection clears a pending CPU takeover deadline; disconnected/departed seats still schedule CPU actions. Melter and Puppet Strings retain their original reaction windows, and the one-hour room expiry and reservation grace remain unchanged. The HUD only counts down actual power reactions; missing CPU alarms still trigger recovery. Run `node tests/private-untimed.mjs` for both match modes and reconnect migration coverage.

## Beta 1.4 — release candidate

Negotiated `pentemon.replay.v1` losslessly compresses repeated replay poses, including stationary and invisible pens, only when smaller. Older clients still receive normal receipts. The prediction worker receives only the match fields it requires. Prediction rendering stops requesting frames after the short prediction window, without modifying authoritative physics. Cache version and tests are updated; the powered-default fixture explicitly disconnects humans before automatic placement and reconnects them afterward. CI runs all ordinary model suites even if one fails and still fails the job on any error. No changes to powers, traits, unlimited human turns, reaction windows or 120 Hz authoritative physics. See `docs/beta-release.md`; live performance and rollout remain gated on verification.

## Multiplayer v1.0 — production promotion (2026-12-23)

The main branch promotes Beta 1.4 RC (68f40fea04030b80de4ad92f3c156086c8dde42a), whose model and browser CI jobs passed. Main uses Worker `pentemon`, a fresh production GameRoom SQLite migration, production-specific rate-limit namespace IDs, and `PENTEMON_LAB=disabled`. The existing `feature/private-rooms-alpha-01` branch remains the separate `pen-fight` staging deployment with its original config. The stable origin warms versioned public assets, never private match data. The production configuration and main CI must be checked on the release commit. Live Cloudflare deployment, real multi-device acceptance and measured resource usage have not been certified by this source promotion. Previous production commit: `fb2bb1d826f722daa596f8660010960a92e0ea53`. Roll back through the known working Cloudflare deployment if required; do not delete the newly provisioned durable namespace without a separate migration review.

## v1.0.1 — home menu visibility hotfix

The Settings and How to Play footer links retain the theme's paper-ink color in idle, hover, focus and pressed states. Their SVG icons inherit that color and cannot shrink. The stable asset cache version is bumped to invalidate cached styles. Browser regression checks compare the actual computed foreground and icon colors in both themes.

## v1.1 Beta — multiplayer quality of life

Room hosts choose 2–8 maximum seats, optional CPU filling, independent power and trait toggles, desk and difficulty. Two connected ready humans are required. Transfer host and remove guests in the lobby; server validates permissions. Finished matches can restart directly in the same room when all remaining players are online. Guest tokens persist locally until leave or expiry; reopening the same origin resumes the room within the existing two-minute reservation (CPU takeover may have advanced play). Invitation URLs contain the code only. Ping, high-latency status, eased reconciliation, compact mobile controls and separate gameplay/cinematic/interface gain buses are included. Existing master volume and mute remain. This is a staging update; live device and resource checks remain required.

## v1.2 Beta — Team Battle and Chaos

Both local Single Player and online rooms expose Team Battle (paired turns / randomized turns) and Chaos. Team matches use 4, 6 or 8 pens in fixed pairs; partners act consecutively in paired mode, while randomized mode shuffles initiative each round. Online partners are paired in lobby join order before initiative is shuffled; a solo player's partner is a CPU. Shared active powers and vault cards are consumed from the supplying pen once; remaining passive charges are mirrored and consumed once per team, including Phoenix, Dimension Break, Iron Shield and Time Turner. Friendly physical collisions remain enabled; allied ringouts are protected by legal repositioning, and hostile targeting excludes allies. Last surviving team wins. Chaos uses 6–8 pens, independent random draws with replacement for each survivor, and expires unused powers and stored cards while preserving applied statuses. Existing Round 1 protection and unlock in Round 2 remain in both modes. Both modes share the existing physics and ability engine. The Beta remains separate from production; run mode regressions and device acceptance before promotion.

## v1.2.1 Beta — larger arenas and fixed team initiative

Team Battle supports 4–12 pens (even counts) in online matches and up to 10 in Single Player. Battle Royale Single Player supports 2–10; online Battle Royale remains capped at eight and Chaos at 6–8 in both. Team random initiative is shuffled once per match. Consecutive initiative uses one draw per pair, assigning adjacent slots and internal member order; the solo reveal displays each draw. Starting arena: 1800×1125 mm up to 8, 1920×1200 for 9–10, 2160×1350 for 11–12. Final arena 960×600. Desk base friction ranges 0.20–0.26; applied to local and authoritative integration, CPU planning and prediction. Existing special-effect friction modifiers remain. Settings display friction values. No physics tick-rate change. Actual match performance must be benchmarked before production promotion.

## v1.2.2 Beta — twelve-pen solo Team Battle

Team Battle now allows 4, 6, 8, 10 or 12 pens in both solo and private multiplayer. Ordinary solo Battle Royale remains 2–10, online Battle Royale 2–8, and Chaos 6–8. The selector explains mode-specific limits and exposes additional CPU personality options. Browser coverage starts a twelve-pen solo Team Battle; model fixtures reflect expanded bounds and desk-specific friction. Production remains unchanged.


## v1.3.0 Beta — Expressive interface

Material 3 Expressive-inspired tonal surfaces, semantic light/dark tokens, asymmetric home actions, grouped settings, responsive setup and room panels, and consistent guide/HUD/control styling. Glass is limited to the non-gameplay cover panel where supported; no additional blur on the moving arena. Build version is shown in the home footer and Settings, not Multiplayer. Existing gameplay, network protocols and original pen artwork are retained. Verify visual appearance on real devices in addition to browser regression.


## v1.4.0 Beta — rebuilt match cockpit

The match DOM is reorganized into a turn island, initiative timeline, utility capsule and contextual action console (desktop side rail, portrait bottom dock). The viewport reserves the measured control space. Semantic Material 3 Expressive-inspired shapes and contrast are combined with CSS translucent glass, edge highlights and backdrop blur on supported devices. Reduced transparency is a persisted setting; economy mode uses opaque surfaces. Spatial transitions and effects transitions use distinct spring-like easing; reduced motion is respected. No physics or protocol changes. Design references: https://design.google/library/expressive-material-design-google-research and https://developer.apple.com/documentation/TechnologyOverviews/liquid-glass. Browser checks include dashboard layout at three sizes, reduced transparency persistence and existing gameplay. Native Apple refraction and real-device frame pacing are not reproduced or certified.


## v1.5.0 Beta — Opaque Expressive setup

Removed glass materials and transparency preference. Rebuilt setup into mode tiles, valid-count stepper and shortcuts, pen carousel, edition segments, expanded desk preview, CPU difficulty tiles, and a dedicated start tray. Shared room pen selection remains functional. Stable arena reservation avoids moving touch targets when the action dock changes. Existing physics and multiplayer protocol unchanged.


## v1.5.3 Beta — portrait arena fit

Compact mobile HUD and dock, stable smaller action-space reservation, portrait-first desk orientation, hidden but functional roster scrolling, auto-scroll only on turn changes, and canvas label clamping. Regression checks cover portrait and landscape sizes, and menu contrast checks normalize CSS Color 4 computed colors through canvas.


## v1.5.3 Beta — Random CPU personalities

Removed manual personality settings and sample solo CPU profiles independently with replacement on match initialization. Duplicate personalities are permitted. Retains v1.5.2 mobile arena fixes. Online CPU behaviour unchanged.


## v1.5.4 Beta — consistent ability indicators

Roster and arena labels share the same icon policy: no ability icons in Round 1, assigned ability first from Round 2, live counters when present, and a slash for spent abilities. Other status effects follow the assigned icon; small canvas labels prioritize it. Chaos displays the current draw. The action dock shows a locked label without an icon in Round 1. No ability mechanics changed.


## v1.6.0 Beta — unified expressive presentation

Original rounded tonal icon set for powers and status effects; opaque shared UI surface styling; raised tabletop edge, restrained textures and lighting; rounded cinematic frame, softer layered camera movement and reduced impact flash; local cast pulses and reduced visual wash; decorative lift on relocation; replay pose interpolation with teleport guards; bounded sprite/shadow caches, lower economy-mode sprite resolution and avoidance of repeated power-icon DOM replacement. All 30 distinct cinematic drawings are retained inside the new frame. Changes are presentation-only, with physics and server protocol unchanged. Actual frame-rate improvement requires a device benchmark; browser regression checks verify distinct icon and cinematic rendering.


## v1.6.1 Beta — readable roster and genuine surface detail

Restored recognizable full-color power symbols and enlarged them. The roster now uses an inline name/icon layout without an empty badge element in Round 1. Replaced the tabletop renderer with seeded original textures inspired by natural oak/walnut grain, knots and pores, speckled high-pressure laminate, laboratory phenolic resin, polished glass and cutting mats. References: https://ambientcg.com/view?id=Wood049 ; https://www.newenglandlab.com/products/subcategory-detail.cfm?subcategory=Phenolic-Resin-Counter-Tops ; https://www.justforschools.co.uk/metalliform-fully-welded-h-frame-craft-table-trespa-1200-x-600mm ; https://desky.ca/products/hardwood-desk-tops . No third-party texture images embedded. Both economy and high quality use the same material algorithm, cached at 720 or 1200 pixels across; setup previews use the actual material. Screen-space slab thickness and shadow remain aligned in portrait and landscape. No friction, collision, or gameplay RNG changes. Browser checks cover deterministic and distinct textures and compact icon-free first-round roster.


## v1.6.2 Beta — illustrated realism materials

Richer tabletop finish: stronger coherent wood figure, warped knots, directional pores and paired highlights, board variation, mid-scale laminate aggregate, satin resin polishing, window-pane reflections, printed cutting-mat markings and aged contact patina. Poly Haven wood table, wood table worn, oak veneer and walnut veneer CC0 catalog entries and Formica material examples were visual references only; no external images are bundled. Textures are still original deterministic art, with clean playable bounds and controlled contrast. Retained cache is generated directly at 800/1440px; no duplicate full-size intermediate during normal gameplay. More pronounced screen-space slab thickness. Updated interaction test checks actual face bounds and alignment instead of obsolete 20-world-unit padding.


## v1.6.3 Beta — arena-first tabletop art

Reduced high-contrast grain and material patterns, raised midtones on dark surfaces, reduced reflection brightness and added small, muted setting-specific decorative details clipped to the outer 14% margins. The central 72% by 72% rectangle has no props. These are baked into the static texture, with no physics objects or friction changes. Renamed Rainy afternoon to Window-side glass desk and clarified classroom/office/study names. Opening arena dimensions (shared by local and authoritative room simulation) are now 1440×900 for 2–4, 1600×1000 for 5–8, 1760×1100 for 9–10, and 1920×1200 for 11–12. Final desk unchanged (960×600). Desktop uses a 5% smaller fit margin, mobile unchanged. Pen contact shadows are slightly stronger. Smaller opening arena is an intentional balance change; props do not affect game mechanics. All textures remain cached and offline.


## v1.6.4 Beta — stabilization

Updated browser regression expectations for the smaller eight-player arena. Fixed placement model readout, CPU/absent-owner action visibility, roster overflow measurement after all chips are ordered, and stale inspection data when an ability or pen object changes during a match. Inspection timers now clean up on dialog close. Texture generation handles one-pixel previews without division by zero. Existing arena sizes, power rules, visuals and multiplayer protocol remain unchanged. This release is a targeted stability pass, not a comprehensive performance audit.


## v1.7.0 Beta — performance pass

Bounded LRU table cache (up to four entries, 8 MiB nominal cached RGBA pixel storage), reuse of material DOM element across quality changes and rematches, conservative label collision broad-phase rejection, reused label direction constants, bounded label-width cache and LRU sprite/shadow caches with color-sensitive sprite keys. Reset dormant frame timing to avoid stale fractional ticks. Fixed the obsolete Rainy afternoon assertion. Added deterministic cache identity/budget regression and a reproducible 4x-throttled Chromium performance script (`python tests/performance.py`) reporting cold/warm texture preparation, 4/8/12-player draw-call median and p95, cache usage and JS heap. These are CPU-side measurements, not physical-device frame rates or battery data. Fixed 120 Hz physics and AI decision algorithms unchanged.


## v1.8.0 Beta — trait contract corrections and balance matrix

Nova now spends Rekindle only on a real Penalty turn; Spectre retains Slipstream across turn boundaries until hit or another flick; Oracle cuts off-centre angular impulse by the advertised 50% without increasing translation. Defensive traits scale the full received linear collision impulse, including glancing contact. Friction support uses the simulation's actual bounds. Shared rules apply to local and authoritative multiplayer. Added 16-trait contract tests, a 48-match pilot and a 792-scenario seeded local-engine sweep (22 legal mode/player-count combinations × 12 surfaces × 3 difficulties). Report separates classic and team power rankings and Chaos round exposures, ranks traits by observed/expected wins, and reports incomplete/invalid games. The sweep is not exhaustive across all drafts, personalities, seeds or human input. Prior 2,160-match report remains historical and is not presented as v1.8 results. No numerical power buffs/nerfs until measured evidence is available.

## v2.0.4 beta

Optional email/password accounts, email verification/resend, password recovery and Turnstile challenge integration. Google and local guest play remain available. No gameplay balance changes. Shared Supabase CAPTCHA enforcement is not enabled by this release.

## v2.1.0 beta — account core

Named presets, sync status and recovery of pending settings, conflict selection, email verification and connected provider display, global and other-device sign-out, account export, privacy information and draft beta terms. Gameplay values unchanged. Production promotion remains gated on live authentication testing and security configuration.

## v2.2.0 beta
Local progression, match result summaries, pen mastery unlock thresholds, and transient authoritative room result summaries. Power XP and achievement definitions await approval. Competitive account XP intentionally disabled until server-side account binding and rewards are implemented. No match history.

## v2.2.1 beta
Local signature mastery preview, reset tokens, milestone achievements and ten-pen experimentation. Exact challenge definitions are present; not all conditions are wired. Secure account progression is not enabled.

Verified progression backend is opt-in through a private Cloudflare Worker secret (see docs/progression.md). No client-side privileged credentials.

Local power mastery title selection and power-themed Mythic KO animation have been added; verified versions remain release gates.

## v2.3.0 beta — Expressive
A unified Material 3 Expressive-inspired interface with tonal color roles, adaptive shape groups, spring-like spatial motion and reduced-motion support. Progression now has accessible tabs and mastery progress indicators. Physics and balance unchanged.

Server-authoritative mastery challenge and achievement transaction added; requires private Worker secret and live end-to-end validation before stable release. Local and verified rewards remain separate.

### v2.3.1 beta
Responsive menu-card sizing follows the menu's available width, retaining intact titles and stacking cards when needed. Added title-wrap/clipping regression coverage; no gameplay changes.

### v2.3.2 beta
Viewport-bound three-step setup, searchable pen/power/desk pickers, visible signature restrictions (own verified room seat metadata only), interactive progression filters and mastery details, inactive cheat-code entry. Compact setup panels and long lists may scroll internally for accessibility; the match page itself does not scroll. No gameplay balance or reward changes.

### v2.3.3 beta
Compact shared local/verified progression dashboard; separate scope toggle, four sections, paginated six-card collections, hidden advanced details and accessible 44px close buttons. Preserves all existing progression data. Corrected setup selection synchronization and updated release workflow actions to Node 24-compatible versions. Cloudflare production Worker must build main only; beta Worker builds feature/private-rooms-alpha-01 only. Dashboard branch control is external to this repository.

### v2.3.4 beta
CPU targeting uses identity-neutral opportunity scores, recent hostile actions, bounded attack saturation, neutral seeded tie-breaking, teammate-safe fallbacks and shared placement suggestions. No power/trait/physics values changed. Targeting telemetry is match-scoped and bounded to 96 pairs; no permanent match history.

### v2.4.0 beta — Owner administration
The account profile exposes a private Owner admin dashboard only after authenticated server authorization. Backend uses a private immutable-UUID allowlist, service-role-only RPC, exact player lookup, bounded progression mutations and an audit record for every write. No client-provided actor, SQL, password access or account deletion is exposed. The existing Worker secret is required. Online and local progress remain distinct; owner may copy their online unlocks into their own browser explicitly without altering gameplay statistics. Admin grants are not earned competitive achievements. Shared Supabase means verified changes affect both releases.

### v2.4.1 beta
Fix compressed selection rows: non-shrinking, content-sized choice cards, readable multiline descriptions, consistent selected indicators, and independently scrolling results. Regression checks cover all powers at four viewport sizes, including the final scroll item. No changes to gameplay, account privileges or progression.

### v2.4.2 beta — Withdrawn sandbox code experiment
Superseded by v2.4.3.

### v2.4.3 beta
Removed cheat codes completely. Experimentation retains its ten-pen Easy CPU, unrestricted power selection and no rewards. No balance or account changes.

### v2.4.4 beta — Sandbox interface polish
Experimentation and tutorial drills share a compact Material-inspired toolbar, searchable power picker, clear mode/reward labels and adaptive icon controls. Existing sandbox mechanics are unchanged; proposed new submodes are not included. Regression checks cover the picker and viewport sizing. No reward, physics or database changes.

### v2.4.5 beta — UI motion
Consolidates conflicting home-menu transforms; adds shared sampled spring easing, separate spatial/fade entrances, and event-driven analytic damped-spring pointer parallax on the decorative SVG cover only. Reduced motion and touch disable parallax; no perpetual animation loop, layout/physics changes, or new dependencies. The requested IJSO branch was inaccessible; this is an independent implementation. Unit tests cover frame-rate independence and browser tests cover motion/reduced motion.

### v2.4.6 beta — Reference-grounded Expressive motion
Adapted the actual uploaded IJSO Jathu_Redesign source: four easing profiles (smooth-animations.css), 80ms home decoration stagger, 15% magnetic pointer response bounded to 4px on icons, cursor-follow highlight (homepage-effects.js), and sliding tab indicator (Our-Team/gooeynav.js). Directional screen entries and shared decorative surface transition run without delaying navigation; progression counters and visible mastery cards animate without changing stored rewards. No particle bursts, root snapshot transitions, scroll hijacking, or game engine changes. Reduced motion respected. Prior v2.4.5 CI and deployment passed.

### v2.4.7 beta — Interactive decorative effects
Adapted 404-effects.js and Our-Team/dotgrid.js / gooeynav.js from the uploaded IJSO redesign: bounded interactive home lattice (150px radius), Experimentation toolbar and picker lattice, 15-particle gooey tab transitions, 28-column dot-masked actual Pentemon logo on non-blocking boot, selection glow, bounded victory and level-up pulse, and convergence particles on actual newly saved local achievement/mastery/level milestones. Online reward receipts are not interpreted as unlocks because they do not expose exact before/after progression. Existing rewards unchanged. No perpetual decorative rendering; no canvas input/physics changes; reduced motion respected. New modes not included.

### v2.4.8 beta — Denser interactive lattice
Home lattice uses 21px nominal spacing, up to 2400 dots, 1.55px radius and stronger contrast. Experimentation controls and picker use 17–18px spacing with bounded counts. Skip spring calculation for settled points outside the interaction radius. Scope ambiguous desk-option browser test to the open picker. No gameplay changes.

### v2.4.9 beta — Touch-responsive lattice
Primary finger contact and movement repel dots in Home and Experimentation, with immediate tap response and elastic recovery on release/cancel. Passive listeners leave scrolling, taps and gameplay untouched. Mouse hover and reduced-motion behavior preserved. Added Chromium touchscreen regression coverage. No gameplay changes.

### v3.5.1 Beta — Consolidated Kinetic feature pass

- Interactive studio lighting and edition roughness/metallicity interpolation in artifact inspection, passive comparisons, individual environment titles, silhouette/sigil particle formations and magnetic primary content. Original geometry remains unchanged.
- Icon-led power cards and static ten-level mastery trees based on existing thresholds. Lobby model thumbnails, connection and team-mode descriptions, tutorial step tracker, visual lab ground-effect scrubber, replay pause and seeking.
- All features use existing local/account data and public room selections. Team assignment remains automatic; online historical match records are not fabricated. No excluded scope is introduced.
- Some approved items are incremental treatments of existing interfaces, not comprehensive redesigns. See docs/kinetic-scope.md for remaining limitations.

### v3.5.0 Beta — Kinetic approved-scope foundation

- Exact checked scope recorded in docs/kinetic-scope.md. Excluded features are not implemented.
- Consolidated final UI cascade, Obsidian/Porcelain palettes, motion tokens, featured interactive Mythic showcase, reusable artifact inspection, material/optical metadata, power type labels, collection sorting and completion summaries, local bounded match history, room artifact labels, experiment-only model/edition choices, categorized settings, camera preview, appearance preferences, collapsible roster and flick meter.
- Existing mode cards, static desk previews, native anime gameplay, simulation and network rules remain. This is a partial approved-scope implementation, not completion of all 82 entries.

### v3.4.0 Beta — Motion and cinematic polish

- Repair the v3.3 shadow GLSL reserved identifier, restoring native scene initialization; keep the previous GPU regression assertions.
- Offline moving pens interpolate the two most recent fixed simulation poses, including wrapped axial rotation and compatible tipping. No interpolation across teleports, cap changes, visibility, elimination or input phases. Network prediction remains authoritative to its existing presentation path.
- Relocation arcs follow committed destinations, with decorative lift/roll and landing sparks; Mythic entrances gain model-specific elevation and rotation. Capped motion, capless rolling, falling and tipping keep the existing physics.
- Confirmed impact particles batch directly in the arena GPU; Canvas compatibility remains. Native vector cinematics use energy sweep and dissolve without raster uploads.
- Replay snapshots preserve independent tip/fall data, interpolate roll and tilt, and offer a bounded full-board cinematic dolly (fixed in economy/reduced-motion mode). Victory model reveal applies to all editions; Mythic retains individual flourishes. Animations remain finite and interruptible.
- New pure motion tests and browser GPU particle coverage. No balance or multiplayer protocol changes.

### v3.3.0 Beta — Scene lighting and camera controls

- Shared dynamic lighting profiles for all 12 desks. Up to two public power casts illuminate desk and pen materials with the same distance attenuation (one in economy mode). Reduced motion suppresses transient light; classic studio lighting is selectable.
- GPU pen geometry projects actual silhouettes onto the desk plane, with a bounded soft-shadow mask and no repeated CPU shadow rasters in the main scene. This is planar shadow projection, not general-purpose shadow mapping.
- Metallic materials sample the desk environment texture for directional color reflections; transparent materials retain scene framebuffer refraction with subtle high-detail chromatic dispersion. No ray tracing or full environment cubemap.
- Five orthographic elevation presets (35/45/60/75/90 degrees) share the original input inverse projection. Classic remains top-down; the world camera stays fixed during gameplay. Preferences stored locally. Native anime choreography is preserved.
- Regression coverage for dynamic lights, shadows and camera mapping. No physical statistics or protocol changes.

### v3.2.5 Beta — Native GPU anime vector artwork

- Render the original thirty illustrated cinematics in the direct arena GPU scene without generating or uploading an animated Canvas texture. Native triangle geometry, nonzero stencil fills, nested masks, rounded strokes, shader gradients, and geometric title glyphs reuse the existing individual art and animation choreography.
- Flatten and cache literal SVG paths, use bounded reusable arena framebuffer and dynamic vector buffer. Preserve public outcome variants and the existing overlapping environmental timeline.
- Retain Canvas artwork for Classic, Compatibility, standalone previews and automatic native-vector fallback. Curves, typography and antialiasing are approximations; this is GPU-native 2D vector art, not new 3D models or a guarantee of higher FPS.
- Regression tests cover geometry and direct GPU path usage for all 30 powers and public outcome variants. Physics, power values and networking remain unchanged.

### v3.2.4 Beta — Direct WebGL arena pipeline

- Enhanced 2.5D draws the desk texture, pen meshes, procedural arena effects, spatial particles and anime shader pass into a shared visible WebGL 2 scene. Reusable GPU framebuffer replaces per-object GPU-to-Canvas copies in the main pen batch; optical materials sample the GPU scene behind them.
- Retain the focusable Canvas overlay for controls, shadows, legacy vector artwork and contact cues; batch its underlay into the GPU scene before native pens. Standalone previews and placement ghosts retain the existing compositor. This is a direct-scene migration, not a complete native recreation of every illustration or a full 3D lighting system.
- Shared 16 MiB / 48-entry GPU mesh budget for the arena; reuse scratch attachments and cached desk texture. Classic 2D and compatibility modes are unchanged.
- Regression coverage for direct scene mesh draws, fallback, and projected clipping. No physics or multiplayer protocol changes.

### v3.2.3 Beta — Full-size GPU-composited anime cinematics

- Restore the original large central cut-in using the original vector artwork as a bounded RGBA texture in Enhanced 2.5D. Shared WebGL context applies color grading, energy sweep, edge highlights and dissolve. Canvas modes and failed GPU initialization retain the artwork.
- Up to 1.4 seconds of illustrated reveal, spatial manifestation starts around 0.67 seconds, and desk transformation starts around 0.75 seconds and continues until the original cast expires. At least 34% of the cast is free of the anime panel.
- Stationary casts use the foreground panel; moving pens and hit indicators are drawn above a translucent panel. Active aiming, target selection and timed reactions suppress it. No gameplay clocks are altered.
- Repair settings persistence test after reload; add GPU illustration coverage for all 30 powers.

### v3.2.2 Beta — Anime + arena choreography

- Restore all original illustrated power cinematics in compact responsive panels, preferentially in unused space outside the desk. On constrained displays the panel occupies a small portion of the board and is drawn beneath pens and gameplay indicators; busy gameplay suppresses in-board panels.
- Default hybrid mode sequences a roughly one-second anime reveal, spatial manifestation and environmental transformation with a short crossfade. Existing game clocks and effects are never delayed. Arena-only mode remains selectable; reduced motion overrides both.
- Preserve original Canvas illustrations rather than pretending they are newly authored 3D artwork. GPU spatial and ground effects remain the matching second stage.

### v3.2.1 Beta — Arena-first power choreography

- Replace opaque in-match anime cut-ins with short world-anchored spatial particle manifestations (GPU projected XYZ points in Enhanced 2.5D, Canvas fallback in other modes), followed by the full desk motif and fade. Existing artwork remains in ability previews.
- Up to 360 ms reveal; no gameplay delay. Motion, aiming and timed reactions suppress the reveal/title and retain unobstructed environmental/contact feedback. Small power-name caption sits above the desk.
- Increase scenery contrast and retain immediate range previews, ice and public contact receipts. Same deterministic presentation clock in replay and live play.
- No gameplay, power, physics or network changes.

### v3.2.0 Beta — Power scenery

- Every one of the 30 powers has its own procedural desk-local visual motif, including passive triggers, weakened casts, and Pandora's Cataclysm; retains existing illustrated cinematics, ice, lava, actual range previews and contact receipts.
- Enhanced 2.5D draws the environment overlay using a bounded WebGL 2 shader; Canvas modes use a low-resolution procedural raster with the same motifs. No texture assets or animation scheduler added.
- Public ongoing conditions get compact stationary accents. Hidden targets, private inventory and inferred ranges are not used. Effects follow the existing cast clock and replay snapshots; attenuate during interaction, and skip in reduced motion.
- All gameplay values, networking and authoritative simulation remain unchanged.

### v3.1.3 Beta — Mythic artifacts and optical materials

- All 16 Mythic pen bodies receive named artifact profiles, distinctive silhouettes, structural ornament and luminous cores inspired by their existing identities and traits.
- Selected Mythic bodies and existing glass windows use actual alpha transmission and screen-space refraction: a local scene capture, opaque inner geometry pass, refractive-index shader and Fresnel response. This is approximate single-surface screen-space optics, not ray tracing.
- Background-dependent optical models bypass settled-pose rasters. Classic and software 2.5D remain compatible; software rendering approximates materials as opaque.
- No gameplay or network changes.

### v3.1.2 Beta — Material laboratory

- Assign model-specific Standard, Epic and Mythic finishes across all 16 pens. Procedural polymer, rubber, metal, carbon weave, resin, wood, ceramic, crystal, iridescence, obsidian and other finishes use model-space coordinates and rotate with the mesh.
- GPU shader uses visual roughness, metallic response, analytic studio reflections, material patterns and emissive runes. Crystal appearance is opaque shading, not actual transparency/refraction.
- Economy rendering suppresses fine patterns; software 2.5D approximates roughness and metallic highlights. Classic artwork stays unchanged.
- Browser hold-rotation regression waits for the actual continuous rotation condition rather than a fixed delay under software GPU load.

### v3.1.1 Beta — WebGL 2 mesh renderer

- Default 2.5D pen meshes now use GPU vertex projection, face lighting and a depth buffer via a shared WebGL 2 compositor. The arena, pen showcases and collection share the same backend.
- Classic 2D and explicit Canvas 2.5D compatibility remain selectable; failed WebGL initialization or lost contexts fall back to Canvas automatically.
- Bounded mesh buffer cache (48 entries, 16 MiB); reuse existing settled-pose raster cache. No external library or server dependency.
- Existing Canvas overlays, power effects and desk composition remain unchanged pending their dedicated roadmap updates. GPU-to-Canvas compositing is still required; performance improvement must be measured.

### v3.1.0 Beta — Complete pen model overhaul

- The 2.5D arena now renders 16 pen designs across Standard, Epic, and Mythic editions as faceted meshes, including clips, grips, layered barrels, and distinct exposed nibs when uncapped. Edition-specific engraving and emissive crests rotate with the model.
- Existing match poses drive axial roll, collision reactions, edge tipping, relocation lift, and falling in local and online play. Setup, room selection, the guide, pen collections, and the victory stage use the same models.
- New players start in 2.5D. Saved renderer choices are respected, and Classic 2D remains available in Settings. Lower graphics tiers use fewer facets, and bounded caches reuse meshes and stationary pen artwork.
- This presentation update requires no changes to physics, traits, powers, progression, or the network protocol.

### v3.0.1 beta — More pronounced 2.5D camera

- Lower the preview camera from 65° to 45° above the table, increasing the visible foreshortening.
- Increase decorative pen and desk depth; preserve the existing projected input mapping, screen-space overlays and classic 2D.
- Full mesh-based pen models remain the next milestone.

### v3.0.0 beta — Dual-renderer 2.5D preview

- Opt-in fixed 65° orthographic Canvas projection with shallow pen and desk extrusion.
- Classic 2D remains the default; local renderer preference persists.
- Inverse pointer projection, screen-space touch cancellation and HUD labels preserve gameplay geometry.
- No new assets, network schema, physics changes or dependency. Full 3D meshes, lighting and cinematic camera controls are future milestones.

### v2.5.2 beta — Crowded-board and multiplayer efficiency

- Prune label placement candidates that cannot beat the current score; preserve the exact original layout and tie-breaking.
- Serialize each replay pose once during repeat-v1 encoding, preserving the existing wire format.
- Avoid allocating replacement FX arrays when nothing has expired.
- Add exact label-layout and replay-wire parity regression coverage. No changes to gameplay balance, physics, or networking protocol.

### v2.5.1 beta — Focused performance and stability patch

- Share analytic spring coefficients across lattice dots without changing trajectories, dot density or motion timing.
- Avoid idle lattice resets/repaints; restore the grid on reopening a hidden screen after interaction.
- Skip arena coordinate conversion for inactive pointer movement and avoid repeated cache enumeration on empty warm requests.
- Update the versioned asset cache and browser regression expectations together. No gameplay balance or server changes.

### v2.5.0 beta — Performance and motion
Slower spring response and UI settling; shared demand-driven UI frame scheduler; clipped lattice repaint around disturbed dots, adaptive canvas backing resolution after consecutive costly frames, throttled metric text updates; lazy tutorial and multiplayer initialization while preserving account recovery, invite and saved room startup. Static asset cache warm excludes dynamic imports. No game-engine or progression changes. Full CSS consolidation and deeper account/engine lazy loading remain follow-up work; actual mobile frame times require measurement.

### v3.6.0 Beta — Deployment and cleanup audit
- Removed three superseded stylesheet copies (68,048 source bytes); their active rules remain in kinetic.css. No player or account data removed.
- Reused exhibit canvas allocations, skipped unchanged inspection metadata and home previews, hoisted lattice animation calculations, stopped disabled background interaction, deduplicated warm requests and bounded concurrent cache insertion. Corrected the local history disclosure and redundant experiment model construction.
- Live beta retrieval displayed v3.0.1 despite passing v3.5.1 CI. Deployment must be independently verified. No production merge or balance changes.

Beta deployment: see [deployment and public version verification](docs/beta-deployment.md). The beta-only CI deployment job requires existing Cloudflare credentials, and refuses a non-beta Worker or superseded commit. Lobby thumbnails are now cached in a bounded 16-entry cache (about 410 KiB of pixel data), and collection cards no longer rebuild their DOM order on every search keystroke.

### v3.6.1 Beta — Home showcase removal
- Removed the Featured Mythic card, its refresh/gallery/inspect buttons, its home-only 3D canvas and associated observers, and the refresh-triggered lattice morph implementation. Restored the original illustrated cover at normal opacity. Ordinary mouse/touch dot repulsion remains; collection, setup inspection, profile showcase and visual lab remain available.

### v3.6.2 Beta — Layout and preview refinement
- Removed free orbit, axial roll, camera and studio light sliders from the artifact inspector; fixed composed preview, cap toggle and edition selector remain. Trait/material comparison moved into an optional disclosure. Shared preview fitting now uses projected model bounds; classic art uses a conservative envelope. Refined home utility links, responsive collection grid, inspector scroll region, settings tabs, laboratory and profile spacing. Added responsive inspector bounds checks. No physics or balancing changes.


### v3.7.0 Beta — design foundation (first milestone)
- Pentemon is the permanent public name. Carbon/Paper semantic tokens, local Mona Sans and Fraunces display font, reconstructed title screen and footer, GSAP entrance choreography, and CSS interactions.
- Opt-in decorative OffscreenCanvas experiment: add `?lattice-worker=1` to the beta URL. Main-thread implementation remains default until real-device comparisons justify switching.
- Restrict lobby header hiding to the arena HUD to address the inspector header visibility regression.
- This is a partial v3.7 milestone, not completion of the 92-item scope. See [scope and validation status](docs/v37-scope.md).

### v3.7.1 Beta — preview spacing and worker default
- Dedicated bounded preview stage separates the canvas, Inspect artifact button and pen picker. No changes to model fitting or artifact inspector layout.
- OffscreenCanvas is preferred for the home dot lattice on supported browsers, falling back automatically. Add `?lattice-worker=0` to compare the existing main-thread implementation. Pointer moves are coalesced; the worker stops rendering when idle or off-screen. No arena/physics migration.
- Restore transparent utility navigation and readable icon/text contrast in all interaction states.
- Added preview geometry, worker-default, touch and fallback regression checks. Performance advantage remains unmeasured on real devices.

### v3.7.2 Beta — Batch 1 (#1–20)
- Opaque How to Play, Settings and Collection buttons with distinct hover, focus and touch states; regression now checks opacity and WCAG contrast instead of mandating transparency.
- Pentemon brand mark, consistent line navigation icons, direct Collection shortcut, responsive art panel, width-capable self-hosted Mona Sans, semantic design tokens and more deliberate spacing.
- Home OffscreenCanvas worker repaints only the disturbed region; fallback retained. Responsive and worker regression checks updated. See docs/v37-scope.md for numbered delivery batches and validation limits.

### v3.7.3 Beta — Batch 2 (#21–40)
- Coordinated presentation motion with GSAP for panel and preview feedback, bounded animation lifecycle, shared timing tokens, sliding edition selector, rollover links, rounded controls, and reduced-motion handling. Existing shared-element and spring interactions retained.
- Reorganized match setup with responsive mode controls, step navigation, back button, player-count grid, larger separated pen preview, and consistent selection states. Existing mode counts, signature locks, pen models, power rules and room selection behavior unchanged.
- Fixed narrow home menu title wrapping by switching to a single-column menu when needed. Added navigation and 12-player selection regression checks. Full graphical and live validation pending.

### v3.7.4 Beta — Batch 3 (#41–43, #50–52, #54–67)
- Power descriptions and category search, full static 8:5 desk material preview, match start controls, progression rank/metrics, achievement emblems, reward labels, history rows, account styling and room presentation. Team pairing still occurs at match start; no invented lobby assignments. Measured ping shown when a valid pong arrives. Settings split into Appearance, Graphics, Motion and Audio. Existing saved camera preferences preserved; default 60° for new preferences, thinner decorative desk edge. Removed legacy selected-card color override. All gameplay, rewards, collection and mastery-tree layouts preserved. CI/visual validation pending. Howler.js pending.

### v3.7.5 Beta — Batch 4 (#68–87)
- Native accessible range inputs with Material-inspired segmented tracks and vertical handles, updated settings controls, compact action dock and roster, lab preview batching, replay elapsed time and match-summary presentation. Preserves all original rules and renderers. See docs/v37-scope.md for remaining partials and verification status.

### v3.7.6 Beta — Batch 5 (#88–90, #92–100)
- Tutorial progress, loading reveal, modal-aware decorative rendering, bounded local performance diagnostics (`?perf=1`, console `PentemonPerformance.snapshot()`), animation conflict cleanup, resize batching and strength/placement display. Both original 20/12 delivery batches are represented in source; incomplete work and validation status are recorded in docs/v37-scope.md. No database, production or balance changes.

### v3.8.0 Beta — Camera and arena batch (partial)
- Extracted bounded projected desk framing; camera zoom and reset, settings preview using existing desk textures and pen mesh renderer, velocity-sensitive trails, expanded projection coverage and explicit touch interaction regression checks.
- The complete new requirements #1–20 are not certified complete. See docs/v38-scope.md for remaining work and verification status. No physics, balance, production or account changes.

### v3.8.0 Beta — candidate r2
- Gameplay camera transitions, projected input hit assistance, shared preview, decorative desk fascia and contraction outline, material/lighting parity improvements, visual tipping/rolling/falling and screen-size LOD. All are presentation/input changes only.
- Local deterministic regression: 62/62. Browser and build verification remain required; see docs/v38-scope.md. This is not a certified completed release.

### v3.9.5 Beta
Settings alignment repair: explicit row grids with independent accessible labels, full-width sliders and fixed value indicators, compact camera reset row, retained desk preview, removed redundant material preview, functional close button, and improved selected-category contrast. No gameplay or preference storage changes.
