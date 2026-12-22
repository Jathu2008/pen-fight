# Planner measurements

The test compares the previous live commit [33fb734](https://github.com/Jathu2008/pen-fight/commit/33fb734069ad7a60c43e5a16976df4e7f913968f) and the revised planner on the same public eight-pen layout. The baseline uses the corresponding original difficulty identifiers. Each sample measures one synchronous planner call on Node 24, excluding worker transport, rendering and animation.

| Menu level | Previous median | Current median | Previous p95 | Current p95 | Current over 2.5 s |
|---|---:|---:|---:|---:|---:|
| Easy | 120.0 ms | 94.5 ms | 350.0 ms | 242.6 ms | 0/32 |
| Medium | 216.3 ms | 128.7 ms | 570.2 ms | 484.1 ms | 0/32 |
| Hard | 298.5 ms | 193.4 ms | 1007.8 ms | 521.6 ms | 0/32 |

Run [planner-benchmark.mjs](../tests/planner-benchmark.mjs) against each source tree. Two runs per build used the order previous, current, current, previous after the match simulations ended. Each run discarded four warmups per level and measured one decision per personality. The p95 uses the nearest rank.

This fixture isolates shot selection and reply planning with no active casts. It excludes the additional Blackhole search and committed Puppet Strings redirects. A shared virtual machine can introduce substantial variance. These timings cannot establish frame rates or performance on a specific device. Browser checks separately verified the module worker, the offline build, Economy mode controls and reduced motion.

## Validation notes

All 16 Node regression suites and four Chromium scripts passed. The browser ran 12 additional matches for desk and replay coverage. They are excluded from the [balance totals](balance.md). The initial run exposed a stale 30° test expectation for Puppet Strings and a six-second page-load timeout under concurrent load. The updated test checks the specified 45° limit. The browser harness allows more time for loading. The game’s decision deadline is unchanged.

The final solver replayed a seed from each difficulty with the same player results, cast records, winner and tick count. The full batch records the first activation per originally assigned power and counts a shield activation on a successful block. No timing or cosmetic result is a gameplay input.
