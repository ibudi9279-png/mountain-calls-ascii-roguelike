# Build log — When the Mountain Calls

Entry for make.fun bounty `u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890`
($8, deadline 2026-12-16T13:00Z). Original desktop browser ASCII roguelike,
static `game/` with no network requests, hand-in via `main.ts` + the kit's
`vendor/makefun-game.ts` (unchanged, sha256 verified against the kit manifest).

## Design

- Seeded pass of 9 connected regions (3x3 snake, region numbers stamped on the
  map), one @ adventurer, keyboard turns (arrows/WASD/HJKL).
- Seed picks exactly one quest: recover the relic, break the curse (salt makes
  it cheap), or drive out the pass-beast. A true clue names real gear in its
  real region plus the chasm (region 4) and ice wall (region 7) answers.
- Gear found in the pass gates danger: rope (chasm/river/snare), ice axe,
  lantern (cave/night/bats), salt (wraiths/curse), crampons (ice/snow),
  rations (heal or throw), flint & tinder (fire scatters wolves/beasts).
- Ordinary encounters are the tactical core: options are computed from gear,
  terrain (scree, snow, bridge, river, ice, pine cover) and creature, each
  showing odds and price — fight, shove off a ledge/bridge, spend the rope you
  will want later, throw the ration that was your healing, light a fire that
  wakes the next region, or flee at a terrain cost.
- Return journey: completing the quest changes the pass — avalanche rubble in
  region 6, the river takes the bridge in region 3, the chasm narrows to one
  ledge, night falls, wolves come down to regions 2 and 5.
- Death ends the run with an outcome screen; homecoming reports turns, hp,
  choices made and creatures dealt with.
- Art: original ASCII drawn in code/CSS only, credited in the game footer.
  No external assets, no libraries.

## Tests

- Node logic tests over 120 seeds: all 9 regions connected, shrine reachable,
  quest distribution relic/curse/beast, clue present, gear placed.
- Encounter test: scree wolf with full pack offers 6 priced options; flee
  costs hp and does not re-engage the same turn.
- Death test: lethal bite ends the run with the death outcome.
- Win paths: relic quest completed at the shrine, return changes applied
  (bridge washed away etc.), gate reached = home; beast driven out with salt.
- Revisions after first tests: corridors clear flavour pines (connectivity),
  pines became passable cover instead of walls (room partitioning), flee
  grants a breath, screenshot poses run the real completeQuest/endRun paths,
  layout compacted so all 6 encounter options and the credits line fit a
  1280x800 screenshot.
- Screenshots: real headless-Chrome renders at 1280x800, each under 256 KiB —
  1-encounter (cover: 6-option tactical choice + full panel), 2-quest
  (seed/region/quest/clue/gear), 3-return (changed pass at night),
  4-end (run outcome). Credits line visible.
- Hand-in: `MAKEFUN_OUTPUT_DIR=<tmp> node main.ts` run twice to separate
  dirs, outputs byte-identical (diff -r clean); dossier.json ~1.24 MB,
  under the 1.5 MiB cap. All game JS parses; page renders with no JS errors.
