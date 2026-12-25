# Pentemon v3.8 — independent audit roadmap

Original v3.7 exclusions remain binding. New numbering is independent. No numerical balance or authoritative simulation changes.

| Release | Requirements | State |
|---|---|---|
| v3.8.0 | 1–20 | R3 CI passed; real-device acceptance and public deployment unverified (missing Actions secrets) |
| v3.8.1 | 21–40 | R1 source candidate; regression and deployment pending |
| v3.8.2 | 41–60 | Pending |
| v3.8.3 | 61–80 | Pending |
| v3.8.4 | 81–100 | Pending |

## Batch 1 — v3.8.0 candidate r2

Source candidate, not certified as a completed release. Original source checkpoint `a448400066263a8e1d81cad6e03370d83b14249b`. All changes are presentation or input-mapping/test changes; no physics kernel, power/trait definition, server, database or production modifications.

| # | Source implementation | Verification |
|---|---|---|
| 1 | Complete-board projected bounds, reserved control area, stable orientation | Deterministic projection checks pass; browser matrix pending |
| 2 | Tight bounded fit, quiet stage surround, preserve physically correct projection | Visual inspection pending |
| 3 | 60° default retained; alternative angles and preferences preserved | Projection checks pass; tactical visual assessment pending |
| 4 | Live material/mesh preview respects renderer, zoom, quality and camera | Browser preview verification pending |
| 5 | Interruptible gameplay camera interpolation in existing render loop; freeze during pointer drag; reduced motion respected | Browser transition test authored, not run |
| 6 | Continuous-angle and viewport corner/inverse tests | Deterministic tests pass; actual browser mapping test pending |
| 7 | Screen-space pen selection and inverse projection; existing keyboard/touch/placement paths retained | Browser input regression pending, including original v3.7.6 drag issue |
| 8 | Persisted bounded 75–100% fit zoom/reset; no playable-edge crop | Projection tests pass; browser persistence pending |
| 9 | Decorative fascia, beveled edges and ambient underside shadows; actual board geometry unchanged | Visual inspection pending |
| 10 | Old noninteractive outline contracts onto the immediately committed true playable edge; local/online common renderer | Visual and live multiplayer verification pending |
| 11 | Contrasting pen highlights and rim response; no changed hit dimensions | Visual inspection pending |
| 12 | Shared surface/power light profile and CPU fallback lighting/shadows | Deterministic lighting tests pass; renderer parity pending |
| 13 | Distinct material roughness, optical/Fresnel fallback transparency and rim response | Model/material tests pass; browser pixel verification pending |
| 14 | Gameplay LOD uses projected pixel width and quality; close-up geometry retained | Mesh/LOD tests pass; performance profiling pending |
| 15 | Visual roll from lateral speed/angular movement, preserve exact capless physical roll | Motion checks pass; visual inspection pending |
| 16 | Interpolated physical hinge onset and recovery | Motion/mesh checks pass; visual inspection pending |
| 17 | Momentum-preserving falling pose with depth, rotation and fade | Motion checks pass; visual inspection pending |
| 18 | Bounded velocity-dependent trails follow model size and body offset | Visual inspection pending |
| 19 | Contrasting active-pen capsule without changing contact geometry | Visual inspection pending |
| 20 | Shared pen model/mesh rendering for gameplay, preview, selection, collection and victory; camera preview uses same showcase | Source audit and mesh tests pass; cross-screen visual inspection pending |

## Evidence and remaining gates

- 62/62 deterministic regression suites passed locally using Node 22.16.0 (same file-selection rule as the CI model job; CI uses Node 24).
- Projection: 6,750 world/screen round trips, 440 viewport/elevation/zoom/compact cases, additional continuous-angle cases; mesh: 96 distinct capped/uncapped model variants at two detail levels.
- Expanded browser matrix is integrated into `tests/interaction.py`; not executed locally. The environment blocks local Chromium navigation with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. Do not bypass that restriction.
- Offline build not run successfully because esbuild is not installed and network access is unavailable.
- Corrected old release-dependent version assertions in `tests/menu.py` and `tests/asset_cache.py`; the previous GitHub Actions browser failure was a stale `v3.7.6 Beta` assertion. This does not establish that the original drag cancellation failure is fixed.
- No real-device frame times, before/after screenshots, live Cloudflare multiplayer, public build marker or live deployment verified. No claim that the 20-item release is complete.
- Internal cache build marker `beta-3.8.0-r2`; public version remains v3.8.0 Beta. Production unchanged.

### R2 CI follow-up
- GitHub Actions run 51741787719: model regression passed; browser camera viewport matrix, interrupted transitions and mouse cancellation passed. The touch cancellation test progressed past the original failure, then the Classic-to-2.5D desk alignment assertion failed. Deployment skipped.
- Follow-up forces a render on changed projection/backing-canvas geometry, including economy mode; the test explicitly selects a non-overhead elevation and waits for the actual aligned rendered frame with unchanged geometric tolerance and diagnostic output on failure. Root cause not confirmed until rerun. No release completion or live deployment claimed.

### Victory overflow follow-up
- Run 51742829816: model regression, offline build, asset cache, camera viewport matrix and existing mouse/touch interaction checks passed. Browser feedback regression failed because Replay left the viewport; deployment skipped.
- Compact victory layout now assigns the match summary and all six rows explicitly, uses fractional tracks rather than percentage columns plus gap, supports narrow landscape, preserves 44px touch targets and allows unusually long summary content to scroll locally. Expanded viewport checks preserve original bounds assertions. Candidate needs CI verification; not the later victory redesign batch.

## Batch 2 — v3.8.1 R1 source candidate

R3 run 51744011870 passed both model and browser jobs. The deploy-beta job succeeded at its guard but skipped publication and public marker verification because Cloudflare secrets were absent. This candidate is a Beta source push, not a verified release.

| # | Source change / evidence to verify |
|---|---|
| 21 | Stable numbered initiative chips, horizontal roster for up to twelve; responsive tests needed |
| 22 | Owner/ally/rival/out markers; correct network seat labels |
| 23 | Three visible effect badges with count overflow, descriptive titles, existing full live inspector |
| 24 | Collision-aware existing label scorer plus crowded-board rejection |
| 25 | Fewer status icons on crowded labels; suppress overlapping low-priority labels |
| 26 | Active turn arrival animation, reduced motion preserved |
| 27 | Tactical dock preview control, bounded responsive action surface, updated targeting feedback |
| 28 | Explicit moves and flick limit in dock context; existing status/charge readouts retained |
| 29 | Bounded forty-event dialog, local toasts and public online receipts/eliminations |
| 30 | Fixed match viewport; local overflow for roster and controls |
| 31 | Explicit touch/keyboard preview, hover/focus preview, two-end field from shared engine |
| 32 | Eligible pen and roster highlights |
| 33 | Dashed excluded pen indicators and muted roster chips |
| 34 | Shared eligibility reasons, including range, ally, shield, silence and cap state |
| 35 | Empty-target warning; targeted powers kept; empty area confirmation preserves self effects |
| 36 | Out-of-range human picks refused before cast; original engine validation/consumption semantics retained, tests added |
| 37 | Existing cancellation retained, Escape also closes preview and clears area confirmation |
| 38 | Existing field union drawn in world coordinates before commitment |
| 39 | Owner-only bank origin metadata for new draws/thefts, weak/full, holder and remaining uses |
| 40 | Shared inventory identity and team holder display; existing authoritative passive/power consumption rules and tests retained |

New deterministic and browser regression assertions are authored, not executed in this environment. All items require CI and visual acceptance. No numerical balancing, physics kernel, account or production changes. No claim that all twenty are verified.

### R2 — player-focused camera (additional user-authorized direction)
- Default 2.5D gameplay camera follows the local player's pen (hotseat follows the current local human, remote/spectator states never expose hidden positions). CPU idle turns retain the human anchor; distant moving opponents widen the frame. Bounded 1.65x portrait / 1.85x landscape magnification, edge-aware pan and damped transitions.
- Full-table toggle and persistent settings; live settings sample uses the same framing. Placement, relocation, global targeting, timed reactions, replay, eliminated/no local human, sandbox drills and Classic 2D use overview. Drag/keyboard input locks the projection. Only public presentation state is read.
- Existing v3.8.1 CI blockers addressed: ability preview button pointer interception, absent optional provenance properties in legacy bank projection, and the deliberate empty-field confirmation regression test. No tests have been removed. Added deterministic camera framing/ownership/smoothing and browser focus checks. CI and actual device validation required. Internal marker beta-3.8.1-r2. No numerical balance or production modifications.

### R3 — camera integration regression corrections
- Run 51753408452: rendering-stub export mismatch in tests/balance.mjs prevented model suites importing the match loop; actual viewport already exported stepPlayerCamera. Stub updated without bypassing simulation assertions.
- Browser player-camera fixture failed inverse mapping. The retained camera layout omitted tilt even though the initial fit computation supplied it separately. Store the same current tilt used by the full-table transform, ensure finite focused projection before publication, and bypass the economy throttle for reduced-motion instantaneous changes. Preserve the original owner, zoom and inverse-mapping assertions; add explicit finite-transform and tilt diagnostics. CI rerun pending.

### R4 — camera control unlock
- Run 51754430857: model regression passed; browser focus, finite coordinates, inverse mapping and input-lock assertions progressed to the final camera toggle click, which timed out because the paused fixture manually cleared drag.active without running normal cancellation or an animation frame.
- Refresh camera control availability synchronously on drag acquisition/cancellation and placement pointer acquisition/release/lost capture. Reset camera frame timestamp while locked to allow immediate resumption. Browser fixture exercises the real cancelDrag cleanup and explicitly asserts the button is disabled during drag, projection is unchanged, and the button is enabled after cancellation before the final real click. No assertions bypassed. R4 CI pending.

## Batch 3 — v3.8.2 R1 source candidate
R4 run 51762793292 passed model and browser regression. The Cloudflare publish and marker steps were skipped; no public deployment claim. R1 retains all numerical balance values, existing physics and original artwork.

| # | Source evidence and outstanding verification |
|---|---|
| 41 | Hybrid artwork behind pens, existing world-space effects retained |
| 42 | Bounded fade envelope, no queue or simulation pause; input/reaction suppression retained |
| 43 | Outcome-scaled power lighting for all existing motifs |
| 44 | Ring Stealer moving glyph and existing source-to-recipient arc |
| 45 | Draw count/cataclysm captions and owner-only drawn-card names; original art retained, public receipt strips card identities |
| 46 | Confirmed success/mixed/blocked/missed receipts; resisted-vs-invalid distinctions remain incomplete |
| 47 | Clipped lava gradient and flowing contours, existing embers and reaction feedback |
| 48 | Layered frost facets, existing desk and barrel ice |
| 49 | Existing charge/status durations retained, explicit Freezer remaining moves and Melter deadline cue added; comprehensive per-power duration audit still needed |
| 50 | Shared receipt classification in local and online cast paths, existing authoritative clocks/audio; full synchronization verification needed |
| 51 | Removed duplicate wordmark from masthead/footer |
| 52 | Footer reduced to source and version |
| 53 | Account entry distinguishes signed-in identity vs guest/local progress |
| 54 | Exact remaining XP to next level in home summary |
| 55 | Original layered illustration retained; touch-driven parallax |
| 56 | Pressure-responsive lattice impulse in worker and main fallback |
| 57 | Setup detail summary and sample pen layout; broader layout polish needs visual review |
| 58 | Actual surface + pen meshes, player count preview toggle; sample positions illustrative |
| 59 | Category filters combined with existing search and availability-aware picker |
| 60 | Persistent detailed match summary across setup steps |

R1 is a source candidate, not a verified 20/20 release. Do not advance while remaining implementation and CI checks are unresolved. No production promotion.

## Batch 4 — v3.8.3 R1 source candidate
v3.8.2 run 51767118229 passed model and browser regression; publishing and live build verification skipped. User requested the next batch. No production promotion.

| # | Source evidence / limitations |
|---|---|
| 61 | Explicit Round 1 and Round 2 tutorial demonstrations |
| 62 | Interactive elimination rule demonstration plus existing physical flick drill; new rule diagrams illustrate rather than simulate full match |
| 63 | Confirm target in reach lesson and existing playable power drills |
| 64 | Interactive shared-charge team rule demonstration using ally predicate |
| 65 | Interactive mutual-knockout/final-hit diagram using last-side predicate; full physical scenario not added |
| 66 | Separate collapsible lab control panel |
| 67 | Select manual seat at a stationary turn; turn order unchanged |
| 68 | Pause/resume, single fixed tick, half/quarter simulation speed local only |
| 69 | Six manual stationary checkpoints, restores board/RNG/clock; external CPU memory is not rewound |
| 70 | Local collision outlines and velocity vectors; trajectory prediction not implemented |
| 71 | Responsive full-size room workspace retains native dialog lifecycle, not a new routed page |
| 72 | Existing shared pen setup retained |
| 73 | Provisional CPU cards and responsive member card grid |
| 74 | Ready/online/host/spectator card distinctions |
| 75 | Explicit lab session marker; existing no-reward authority retained |
| 76 | Separate lab-control and original seat labels; disconnected humans keep player identity |
| 77 | Cancel stale clips on connection loss, refresh stored room expiry |
| 78 | Keep authoritative sequence checks; no speculative state on reconnect |
| 79 | Same-sequence reconnect during incomplete clip regression added; other reaction cases retained |
| 80 | Existing multiplayer model/controller tests retained; independent live browser clients still unverified |

R1 is not a verified 20/20 release. Full model/browser regression and real-device/live-room verification required. No numerical balance or account changes.

## Batch 5 — v3.8.4 R1 source candidate
Prior run 51787601305 passed model and browser tests; Cloudflare publication and marker checks skipped. This is the final planned source batch, not a claim of 100 verified requirements.

| # | Source evidence / limitations |
|---|---|
| 81 | Keep result actions in fixed responsive panel; expanded stats in separate dialog |
| 82 | Suppress live HUD during result without changing layout |
| 83 | All winning team members named, including eliminated teammates |
| 84 | Shared pen renderer draws winning team portraits |
| 85 | Display-only credited XP breakdown and animated bars; verified totals never recomputed |
| 86 | Actual capped local XP delta, no-reward practice/lab explanation, existing verified statuses |
| 87 | Final standings, ranks and eliminations in details dialog |
| 88 | Recorded elimination ordering; authoritative online order where available |
| 89 | Existing replay/rematch/home/leave preserved; independent online replay not implemented |
| 90 | Same-sequence server reward refresh; no client account reward mutation |
| 91 | Real CI CPU proxy baseline recorded, stage timing instrumentation |
| 92 | Added measured power-effect render fixture; actual new results pending |
| 93 | Existing bounded geometry/material/desk caches retained, evicted raster storage released |
| 94 | Existing lazy shader compilation; failed shader/program cleanup; dedicated shader prewarm not implemented |
| 95 | Existing idle and hidden-tab loop suspension retained |
| 96 | Shrink large GPU transient targets when hidden, preserve bounded reusable assets |
| 97 | Adaptive quality hysteresis plus conservative offscreen mesh culling in local focus mode |
| 98 | Existing desktop/mobile viewport tests extended; physical devices not tested |
| 99 | Labelled result dialog, keyboard/touch detail controls, reduced-motion XP bars; full audit pending |
| 100 | New deterministic result and rendering-budget tests, extended browser and profiling fixtures |

Known outstanding scope across earlier batches is not silently closed. No numerical balance, account schema or production changes. Full CI, visual acceptance, physical-device performance and live publishing remain outstanding.

### v3.8.4 R2 — playable How to Play
User requested replacement of the modal tutorial with a tutorial match. How to Play now lazily opens seven real local practice scenarios in the shared arena, with instructions, completion gated by engine outcomes, retry/continue and exit. Normal placement/rotation, relocation, fixed-step flick/collision, Round 1 reversed elimination, weak targeting, shared team inventory and victory paths are reused. No XP; no competitive rule or numerical changes. The older searchable/previewable rules and powers reference is separate from the main tutorial. The final mutual knockout rule is explained in the victory objective, not a separate forced mutual knockout simulation. Scenario layouts reset between objectives. Added completion predicate tests and full engine-action browser scenario; browser CI not yet run. Also addresses R1 browser failure at 360x800 by constraining the four result buttons to a two-column grid and reducing trophy size. Existing result bounds assertions retained.

### v3.8.4 R3 — home cleanup
Removed the obsolete masthead and its grid row; compact footer aligns identity/version with Rules & powers and Source, wrapping on small viewports. Main entry renamed Tutorial Match. First-turn toast uses Your turn for the tutorial seat and single local human, preserving other seat announcements. Run 51792847672 model tests passed; browser failed in tests/check.py because the reference-navigation test still clicked the repurposed #learn button. Corrected the entry selector, preserved existing assertions and added footer geometry and tutorial announcement coverage. CI and live deployment pending.
