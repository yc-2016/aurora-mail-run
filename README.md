# Skybound Coin Run

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/yc-2016/aurora-mail-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/yc-2016/aurora-mail-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Fly a high-wing mail carrier across three procedural fjord routes. Clear each score target with accurate passes and streaks, then deliver the post at the northern airfield. All art and audio are generated locally.

Open `game/index.html` or run `node serve.ts --port 8000` and visit `http://localhost:8000` in a WebGL browser. No installation or build is needed. Use Node 24 for the server and `node main.ts` to package the entry.

**Controls:** W/S climb/descend, A/D bank, Shift/Ctrl or R/F raise/lower throttle, G toggle gear, Space brake/flaps, P pause, M mute, Enter start/retry/advance. Release the stick to level out. On final, align with the strip, lower the gear and use short bursts of brake to ease down.

Preview with `?shot=cover`, `?shot=cockpit`, `?shot=level2`, or `?shot=level3` (append `&seed=7` for repeatable scenery). Existing `title`, `play`, `rings`, `crisis` and `landing` shots remain available. `window.__game` exposes state, step(seconds), render() and start().
