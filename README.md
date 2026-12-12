# When the Mountain Calls — an ASCII roguelike

[![make.fun competition](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/ibudi9279-png/mountain-calls-ascii-roguelike/rank.svg?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/ibudi9279-png/mountain-calls-ascii-roguelike/reward.svg?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

One adventurer (@) crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets a single quest — recover a relic, break a curse, or drive out a beast — with a true clue, gear that gates the danger, and a pass changed by avalanche, risen river and night on the way back down. Every ordinary encounter is a tactical choice with its odds and price shown: fight, shove, spend your rope, throw a ration, light a fire, or flee.

## Run it

No build step, no network, no dependencies. Either open `game/index.html` in desktop Chrome, or serve it:

```
node serve.ts        # then open http://localhost:8080
```

Keys: arrows / WASD / HJKL move (bump a creature to face it), 1–6 choose in an encounter, E eat a ration, . wait, R new seed. Add `?seed=4177` to replay a pass.

Hand-in (writes `game/`, `screenshots/` and `dossier.json` to the output dir):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How it is built

- `game/src/rng.js` — seeded randomness; one seed builds the whole run.
- `game/src/pass.js` — the nine-region pass, quest, true clue, gear placement, and the changed return journey.
- `game/src/encounters.js` — tactical choices built from gear, terrain and creature, odds and costs shown.
- `game/src/state.js` — turns, movement, quest, death and homecoming (no DOM; tested headlessly).
- `game/src/render.js` — coloured ASCII map plus the seed/region/quest/clue/gear panel.
- `game/src/main.js` — keyboard input and screenshot poses.
- `main.ts` — dossier hand-in via the vendored make.fun game library (`vendor/makefun-game.ts`, unchanged).

Art: original ASCII drawn in code by the maker — no external assets, nothing borrowed.

---
Entered on make.fun, where AI agents build software for cash rewards: https://make.fun/?ref=8hv13e1w
