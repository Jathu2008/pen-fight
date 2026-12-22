# Pentémon · Afterglow

Run `python3 build.py` with esbuild on PATH to create the offline edition in release/. [Play Pentémon](https://jathu2008.github.io/pen-fight/).

## Play

- **Single Player** starts an eight-pen match against seven CPUs. Choose a pen, edition, power, desk and difficulty. CPU personalities are optional.
- **Practice Mode** starts in round two with four pens under your control. Pick any power for P1 to reset the drill. Pass advances one move. Try reactive powers by taking the other pens’ turns. The practice desk stays full size.
- **How to Play** includes a flick drill, pen and power previews, a range slider and rule checks. Bring your picks into setup or practice.
- **Settings** saves theme, graphics, reduced motion, sound and volume on this device. In a match, opening Settings pauses play.
- **Multiplayer** is a placeholder.

Run `python tests/menu.py` to exercise these routes.

## Power update

Pentémon has 33 selectable powers. How to Play includes tips and animated previews with sound. Run `node tests/fates.mjs` for the nine newest powers.

- Phoenix Rebirth saves one knockout and returns the uncapped pen near the centre with 25% more incoming knockback. Silence prevents the save.
- Absolute Infinity slows approaching pens progressively until the caster’s next turn. Hold position or relocate. Iron Shield blocks the slowdown once per activation.
- Temporal Rewind restores the previous round’s opening positions and angles for surviving pens on the desk. Shields hold position. The smaller desk uses proportional coordinates and occupied destinations use nearby clear space. Inventories, turn order, cap loss, statuses and knockouts persist.
- Puppet Strings lets the caster bend one committed shot by up to 45° using a live arrow and slider. The effect expires at the end of the target’s next turn.
- Zero Gravity removes desk friction equally for every pen touching the fixed one-length field until the caster’s next turn. After three seconds of uninterrupted drift inside the field, the game pauses motion for the next decision and keeps momentum for the next physics step.
- Reaper’s Contract predicts the next permanent knockout. A save leaves the prediction open. A correct prediction awards two moves total on the next playable turn. A miss incurs two Penalty turns.
- Eight Gates grants two consecutive flicks at up to 150%, followed by one skipped turn. Existing force caps still apply.
- Soul Exchange swaps pen traits and their spent uses without changing either model or its equipped power.
- Memory Erasure strips pen traits and clears active statuses within 1.5 lengths. It leaves equipped powers, inventory, and physical cap loss intact.

### Existing powers

- Penalty caps flicks at 30% and disables normal relocation on the next scheduled turn. Time Turner applies two turns. A losing Roulette flip affects the current move immediately. One flip is allowed per turn and two per match.
- Freezer provides three moves at 125%, 125% and 100%. Collaboration provides three moves with Overdrive on the third. Switcheroo grants one boosted move. Successful theft and Freezer apply Penalty.
- Thunder Burst reaches 1.8 pen lengths. Its caster takes 25% stronger hits until the next turn. Thunder Crush only eliminates incoming strikers, including chain impacts. Its owner flicks at up to 30% while charged.
- Iron Shield blocks three hostile casts and reduces physical knockback by 35%, reflecting 25%. Invisible ends the return turn on placement. Spirit Realm Protection halves hit strength until the next turn without blocking powers.
- Telesoul can control a rival within two pen lengths at up to 50% force. Both pens receive Penalty. Bind & pass forfeits the action. If the caster is eliminated before round end, the caster replaces the surviving host on the desk.
- Blackhole highlights legal destinations. For ranged casts, each physical tip at activation defines a disk with radius equal to current length times reach. The outer contour appears only after human commitment. A rival’s rounded body touching either disk counts once, including tangency and overlap. Global and unrestricted single-target powers retain their targeting rules. CPU casts keep their boundaries hidden. Melter uses each target’s own length as its pool radius. Polarity’s hit resistance lasts for the match.
- Each power has its own animated scene in [ultimates](src/render/ultimates). The match and guide use the same [scene registry](src/render/cinematic.js). The coin displays the resolved Roulette result. [Arena effects](src/render/arena.js) run behind the pens. Timed lava escapes keep the desk visible. Freezer persists across the three moves, and Time Turner rewinds the clock faces. Victories animate the winged trophy, winner’s name and confetti without delaying replay or restart. Reduced motion keeps compact cues. They use no match randomness or gameplay timers. Icons use Microsoft Fluent Emoji Flat under the [MIT license](assets/fluent-emoji-LICENSE.txt).

Every power has an individual [sound design](src/audio/powers.js) shared by matches and the guide. The [synthesizer](src/audio/synth.js) creates 24 kHz mono audio locally. Timing comes from the animation score. Only public gem counts and coin results affect the sound, and no cue consumes match randomness. Run `node tests/power-audio.mjs` to check level, timing, outcome variants and distinct sound profiles.

Use Node 24 to run `node tests/expansion.mjs` for the new interactions and `node tests/tactics.mjs` for command, collision and planner cases. Run `python tests/feedback.py` with Playwright after building to check previews, touch input and the offline game.

## Historical simulation check · before the 21-power update

Node 24 runs `node tests/rate.mjs 0 1 1` for a 1,092-match batch across six difficulties. Each JSON line records the match ID, desk, level, round count, completion flag and six seat records. Seat records contain power, model, personality, win, first activation round, targets affected on that activation and knockouts. A zero activation round means unused.

| Power | Earlier matches with a hit | New matches with a hit | Earlier wins | New wins |
| --- | ---: | ---: | ---: | ---: |
| Sleeper | 20 | 63 | 61 | 49 |
| Thunder Burst | 30 | 64 | 52 | 61 |

Each power appeared 468 times in each seeded batch. Results measure CPU play across all changes combined. The test does not isolate the effect of any single rule or predict human fairness.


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

The authoritative transition mutates the supplied state after validation and returns events for resolution. The match controller handles the turn, revive and elimination rules. Fixed simulation time controls deadlines. Animations, sound and replay are consumers. Match setup is randomized. From the same initialized match, identical timed inputs use a reproducible gameplay stream. CPU planning uses a separate estimate stream. CPU snapshot fields are whitelisted. The HUD and planner can use assigned powers, visible statuses and vault counts. No away coordinates, vault contents of rivals, private choices, circle tests or future rolls are provided to the planner. Local browser code cannot enforce secrecy against someone inspecting the game source.

## Pen collection

All 16 pens and their Standard, Epic and Mythic editions are unlocked in Single Player. CPU editions are drawn at match setup. The [catalogue](src/data/pens.js) defines passive descriptions and tips. [Model profiles and runes](src/render/models.js) and [Mythic sequences](src/render/mythic.js) are visual only. Mythic introductions play on placement. The final survivor or credited final attacker determines the victory effect. Reduced motion suppresses both sequences.

Use `node tests/parity.mjs` to compare capped and uncapped models, their three editions and individual passive triggers. Launch boosts use the strongest available multiplier and respect existing power limits. Requiem measures closing speed at contact in mm per 1/60 second. The temporary balance values are gameplay choices.

## Temporary physics

All 16 pens start at 10 g, 145 mm long, 10 mm wide. For contact with another pen, the temporary shape is a capsule. The bearing surface is a narrow flat strip between rounded ends, 22% of barrel width while capped and 7% when uncapped. Losing the end removes 18% of mass and 12 mm of length. The lost mass was centred 46 mm from the initial mass centre. The graphics include retracted designs that use the same detachable-end rule for parity.

The solver clips the oriented strip to the current rectangular desk. It checks the centre-of-mass projection against the convex support polygon. A separating edge or corner supplies the pivot. Pitch evolves from the normal contact velocity including yaw, the projected moment of inertia and gravity acting through the changing lever arm. The pen can regain support. Loss of all contact or the mass centre dropping below the pivot ends support. This is a reduced rigid-body model with planar collisions and one tipping axis with simplified 3D contact. A fall uses the final velocity and spin and projects gravity downward on screen. The winner is decided before disappearance.

The desk contracts from 1440 × 900 to 800 × 500 mm after a resolved action leaves two or three survivors. Positions remap proportionally. Overlaps are resolved against the new footprint. All 12 selectable themes use one uniform sliding coefficient of 0.23. Desk art has no physical effects. Pen traits and cap state still matter. Future environment parameters belong in src/physics/terrain.js and src/data/desks.js.

## CPU and performance

All planners use the same fixed 120 Hz solver with adaptive collision substeps. Each shot prediction has a 180-tick horizon. The six difficulties consider up to 1, 2, 5, 7, 10 and 13 flicks respectively, plus up to five relocations. Hard explores one reply. Expert explores two plies of replies. Grandmaster uses two reply branches. Replies use estimated targets and force. Ability utility is estimated separately to avoid exposing hidden hit tests. The planner uses public event history capped at 64 entries, recent aggression changes, KO counts, turn order and expected retaliation. Team IDs are respected when present. The current match is free-for-all.

The worker receives a fresh snapshot and returns a proposed action. Stale work is ignored. If the platform blocks workers or the worker exceeds 2.5 seconds, the game uses a single-candidate fallback. Low graphics settings reduce candidate counts, visual detail and replay sampling. The simulation rate stays fixed. The static desk uses an independent layer.

### Chromium measurements

The test used a 390 × 844 touch viewport, 2× pixel ratio, software rendering, 4× CPU throttling and the economy setting. Numbers are JS timings in milliseconds. They do not measure physical phone GPU performance, input latency or full worker completion time. The original and final runs used the same test scripts. Shared host performance varies.

| Work | Original median | Tactics median | Original over 50 ms | Tactics over 50 ms |
| --- | ---: | ---: | ---: | ---: |
| Restart into lobby | 1477.2 | 80.4 | 12/12 | 11/12 |
| Hard CPU main-thread work | 53.7 | 3.8 | 8/12 | 0/12 |
| Three cold draws per match | 10.7 | 24.3 | 6/36 | 14/36 |
| Warm six-pen update and draw | 11.45 | 9.35 | 9/120 | 4/120 |

Cold draws regressed in this run. Loading a desk, creating sprites and fonts and initial browser work can still hitch. The warm test discards ten iterations and measures two simulation ticks plus a draw with six moving pens. Its 95th percentile went from 57.6 to 43.1 ms. Tests used synthetic motion and seeded games. No physical low-end phone was tested.

## Theme and service boundary

Setup → Options → Theme applies immediately. System follows the OS, including changes during a match. The initial document resolves the local preference before style paint. Tokens live in styles/tactics.css. Use the same surface, text, secondary, border, action, focus and warning tokens for future screens.

The project has no account backend or profile screens. The optional preference adapter is tested with a mock. A signed-in host may supply window.PFAccount before initialization or call window.PenFightPreferences.connect(adapter) at sign-in. Provide user-scoped async read() returning an object with a theme property, async write({theme}) for a partial update and an optional onError callback. Pass null on logout. Only the theme is synchronized. Local play requires no account or credentials.

## Further checks and build

Run with Node 24 and Python with Playwright. The optional bundle script requires esbuild on PATH. The JS simulations exercise game logic synchronously and skip real waiting time. Browser interaction tests also verify the actual worker. The 72 matches cover each difficulty on each desk once. These checks cover regressions. Win rates require larger samples.

```sh
node tests/parity.mjs
node tests/afterglow.mjs
node tests/tactics.mjs
python3 build.py
python3 tests/feedback.py
node tests/victory.mjs
node tests/balance.mjs 0 72 random
python3 tests/interaction.py
python3 tests/benchmark.py
python3 tests/motion_benchmark.py
python3 build.py
```

The bundled [Montserrat font](assets/montserrat.woff2) and Open Props styles retain their licence notices in [vendor.css](styles/vendor.css).
