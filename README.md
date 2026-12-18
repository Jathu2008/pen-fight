# Pen Fight

[Play Pen Fight](https://jathu2008.github.io/pen-fight/) · Six pens, one desk, last pen standing.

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
| Abilities and descriptions | [Power catalogue](src/data/powers.js) and [rules](src/game/powers.js) | [CPU decisions](src/ai/abilities.js), [icons](src/ui/status.js), [effects](src/render/effects.js) and [guide](src/ui/guide.js) |
| Table size, materials and obstacles | [Desk profiles](src/data/desks.js) | [Terrain generation](src/physics/terrain.js) and [desk artwork](src/render/desk.js) |
| CPU personalities and shot selection | [Personality profiles](src/data/personalities.js) | [Strategy](src/ai/strategy.js) |
| Turns, scoring and endgame | [Match rules](src/game/match.js) | [Placement](src/game/placement.js), [roster](src/game/roster.js) and [simulation loop](src/game/loop.js) |
| Pen mass, overhang and contact | [Body properties](src/physics/body.js) | [Geometry](src/physics/geometry.js) and [collision response](src/physics/collisions.js) |
| Camera, quality and replay | [Viewport](src/render/viewport.js) and [replay](src/game/replay.js) | [Scene](src/render/scene.js) |
| Player controls and menus | [Input](src/ui/input.js), [setup](src/ui/setup.js) and [lobby](src/ui/lobby.js) | [HUD](src/ui/hud.js), [player colours](src/data/players.js) and [sound](src/audio.js) |
| Layout and styling | [HTML](index.html) and [styles](styles/) | Preserve stylesheet order. Theme and responsive rules override the base layout. |

## How the game starts

[main.js](src/main.js) connects browser events, starts a match and opens the first-run guide. [runtime.js](src/runtime.js) holds configuration, the simulation clock, the current match and the viewport. Each restart replaces game.state. Read it when handling an action instead of saving a reference across restarts.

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

## Publishing

GitHub Pages serves the repository root from main. Publish HTML, modules, styles and assets in the same commit. Keep relative URLs so the site works under /pen-fight/. After deployment, check the guide and play a turn with the browser console open.

The bundled [Montserrat font](assets/montserrat.woff2) and Open Props styles retain their licence notices in [vendor.css](styles/vendor.css).
