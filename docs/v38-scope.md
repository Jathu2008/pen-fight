# Pentemon v3.8 — independent audit roadmap

Original v3.7 exclusions remain binding. New numbering is independent. No numerical balance or authoritative simulation changes.

| Release | Requirements | State |
|---|---|---|
| v3.8.0 | 1–20 | Partial source implementation; CI and live acceptance pending |
| v3.8.1 | 21–40 | Pending |
| v3.8.2 | 41–60 | Pending |
| v3.8.3 | 61–80 | Pending |
| v3.8.4 | 81–100 | Pending |

## Batch 1
1. Implemented: projected bounds fitting, pending verification.
2. Partial: reduced framing margins; wide low-elevation composition needs screenshots.
3. Existing 60° default retained; camera quality pending verification.
4. Implemented: settings preview using real texture and mesh assets; pending browser verification.
5. Partial: interruptible preview transitions only; gameplay camera remains immediate for precision.
6. Implemented: expanded coordinate tests, pending CI.
7. Partial: interaction regression uses projected positions and explicit state assertions; all angles require browser tests.
8. Implemented: bounded 75–100% fit zoom and reset; pending verification.
9. Existing desk extrusion and bevel; improvements pending.
10. Pending: final desk contraction animation.
11. Partial: adaptive framing; no altered collision dimensions.
12. Existing lighting and shadow system; improvement pending.
13. Existing material system; improvement pending.
14. Existing detail tiers; audit pending.
15. Existing axial roll; improvement pending.
16. Existing tipping; improvement pending.
17. Existing falling motion; improvement pending.
18. Implemented: velocity-dependent bounded trail opacity, pending visual verification.
19. Existing active-pen highlights; improvement pending.
20. Pending cross-surface model/artwork verification.

Prior v3.7.6 CI interaction failure at tests/interaction.py:313 remains unverified. Regression setup waits for aim, checks projected coordinates and each cancellation transition without changing game mechanics. No claim that the root cause is confirmed or tests have passed. Production untouched.
