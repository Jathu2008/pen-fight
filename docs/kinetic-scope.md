# Kinetic — approved checkbox scope (24 December 2026)

82 of 102 checkbox entries approved. The following 20 entries are explicitly excluded; retain existing behavior, do not introduce new versions of them:
- Selective Liquid Glass effects on floating controls.
- New interactive Classic/Team/Chaos mode cards.
- Live 3D desk previews.
- Material/lighting previews for every desk in match setup.
- On-demand anime previews for all 30 powers.
- Cinematic transition from setup into arena.
- Animated mastery progression paths.
- All 13 standalone v3.5.7 items: full keyboard navigation overhaul, touch-first overhaul, screen reader compatibility overhaul, reduced-motion alternatives audit, contrast verification audit, color-blind indicator overhaul, touch-target audit, portrait/landscape audit, safe-area overhaul, theme consistency audit, obsolete-element removal audit, every-screen visual consistency audit, all-feature accessibility audit.
Existing accessibility and gameplay functionality must not be removed. The unchecklisted v3.5.6 table is not independent authorization; implement only effects directly required by checked items.

## Approved scope
- Foundation: unified design system, Obsidian/Porcelain, typography/spacing/borders/shadows/radii, controls/dialogs, icons, M3 interactions, responsive layouts, CSS consolidation, motion tokens, loading/empty/error states.
- Home: redesign, dot logo, dense lattice, mouse/touch elasticity, particle morphing, cursor/touch light, featured rotating Mythic, artifact ambient color, gooey nav, magnetic primary actions, screen transitions, real boot progress, suspend hidden backgrounds.
- Setup: mode selection, pen carousel, 360 inspection, capless preview, edition switching, material morph, passive comparison, power cards, active/passive/reactive categories, player/CPU configuration.
- Collection/progression: gallery, 16 showcase environments, editions, light/material inspection, lore, power mastery trees, reward convergence, achievements, rarity unlocks, completion stats, search/sort/filter, stats, history, profile customization.
- Multiplayer/settings/lab: multiplayer landing, lobby, readiness, artifact player cards, connection status, invitations, team assignment presentation, reconnect/error, settings categories, graphics/camera preview, motion speed, UI scale, background intensity, experimentation, powers/traits, material/light/FX controls.
- HUD: redesign, arena space, contextual controls, collapsible roster, order, effects, power controls, flick meter, targeting, rotation/relocation, touch cancellation, pause, elimination notices, knockout typography, round transitions, victory, winning model, replay controls, tutorial.

## Release tracking
This first implementation is a foundation and partial feature pass, not completion of every approved item. Subsequent changes must remain inside this scope. No physics/balance/network rules or database changes.

## v3.5.1 status
Added studio lighting and finish interpolation, comparison, static power mastery trees, particle silhouette/sigil formations, magnetic content, power icon cards, lobby model previews, connection/team-mode presentation, visual laboratory, replay pause/seek and tutorial step track. Existing profile editing, mode selection, ability controls, victory presentation and seven interactive lessons remain functional rather than being replaced wholesale.

Limitations: environment backgrounds use shared procedural styling and individual colors/titles, not 16 fully authored 3D worlds. Material transition interpolates roughness and metallicity of the target model, not mesh topology. Local history is bounded to 30 newly recorded matches; verified historical match rows are not added without backend work. Team selection follows existing automatic assignment; no new assignment protocol. Not all 82 entries should be considered complete: comprehensive new navigation and HUD layouts, detailed rarity-specific animation, expanded profile customization and full mobile visual validation remain incomplete. Exclusions remain binding.

Additional v3.5.1 polish: sixteen deterministic themed exhibition backdrops (eight geometric families with distinct profiles), personal device-local favorite artifact showcase, direct gallery shortcut, rarity-dependent reward particles, selected power icons, broader UI typography scaling, and demand-driven paused replay. These do not add backend features or change approved exclusions. Comprehensive physical-device testing and bespoke full-screen redesigns remain unverified.

Browser regression on the initial v3.5.1 commit identified overflow in the 320×568 Experimentation toolbar. Explicit grid rows and minimum button sizes were added; original regression assertion retained. Latest validation is pending.

## User revision — v3.6.1
Featured Mythic home showcase and its refresh-triggered lattice morph are explicitly removed. Do not reintroduce them. Existing cover artwork and regular pointer-driven lattice remain. Artifact collection and inspection remain available through existing navigation.

## User revision — v3.6.2
Free 360° artifact rotation and inspector camera/roll/light sliders are removed in favor of a fixed composed view. Keep the edition and capless previews and optional material/trait comparison. Refine shared layout, not additional decorative effects. Existing gameplay camera settings and dedicated visual lab remain.
