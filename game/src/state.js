// state.js — one run of the mountain: turns, movement, pickups, the quest,
// the changed return journey, and death or homecoming ending the run.
// No DOM here, so the same rules can be tested headlessly in Node.

import { makeRng } from './rng.js';
import { W, H, GEAR, REGION_NAMES, generatePass, changePassForReturn, regionAt } from './pass.js';
import { ENEMIES, encounterOptions, hazardOptions } from './encounters.js';

// Pines (t) are cover you can push through, not walls: only rock and
// avalanche rubble truly block a tile.
const BLOCKED = new Set(['#', '%']);
const HAZARDS = new Set(['O', '^', '~']);

export function newRun(seedText) {
  const pass = generatePass(seedText);
  const state = {
    seed: pass.seed,
    pass,
    tiles: pass.tiles,
    rng: makeRng('run:' + seedText),
    player: { ...pass.start },
    lastSafe: { ...pass.start },
    hp: 12,
    maxHp: 12,
    turn: 0,
    gear: { rope: 0, axe: 0, lantern: 0, salt: 0, crampons: 0, ration: 1, flint: 0 },
    items: pass.gearSpawns.map((g) => ({ ...g, taken: false })),
    enemies: pass.enemySpawns.map((e) => ({
      ...e, hp: ENEMIES[e.kind].hp, alive: true,
    })),
    questDone: false,
    returning: false,
    changes: [],
    encounter: null, // { title, note, options, enemy? }
    log: [],
    over: null, // { won, headline, lines }
    smokeAlert: false,
    kills: 0,
    choicesMade: 0,
  };
  state.tileAt = (x, y) =>
    x < 0 || y < 0 || x >= W || y >= H ? '#' : state.tiles[y * W + x];
  state.region = () => regionAt(state.player.x, state.player.y);
  say(state, `Seed ${state.seed}. ${pass.quest.title}: ${pass.quest.goal}`);
  say(state, pass.clue);
  say(state, 'Move with arrow keys / WASD / HJKL. Bump a creature to face it; 1-6 choose in an encounter.');
  return state;
}

export function say(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

const enemyAt = (state, x, y) =>
  state.enemies.find((e) => e.alive && e.x === x && e.y === y);

/** How far the player can see: cave and night shrink it, lantern restores it. */
export function sightRadius(state) {
  const inCave = state.region() === 5;
  let r = state.returning ? 7 : 99;
  if (inCave) r = Math.min(r, 6);
  if (state.gear.lantern > 0) r = Math.max(r, inCave ? 11 : 12);
  return r;
}

/** End the run with its outcome. Exported for screenshot poses and tests. */
export function endRun(state, won, headline) {
  const region = state.region();
  state.over = {
    won,
    headline,
    lines: [
      won
        ? `You came home through the changed pass in ${state.turn} turns, ${state.hp} hp to spare.`
        : `The mountain keeps you: died in region ${region}, ${REGION_NAMES[region - 1]}, on turn ${state.turn}.`,
      `Quest: ${state.pass.quest.title} — ${state.questDone ? 'done' : 'unfinished'}. Seed ${state.seed}.`,
      `${state.choicesMade} hard choices made, ${state.kills} creatures dealt with.`,
      'Press Enter or R for a new seed and a new pass.',
    ],
  };
  state.encounter = null;
}

function checkDeath(state) {
  if (state.hp <= 0 && !state.over) {
    state.hp = 0;
    endRun(state, false, 'DEATH ENDS THE RUN');
    return true;
  }
  return false;
}

/** Quest completion flips the pass into its changed return state.
 * Exported so screenshot poses run the real return-changes. */
export function completeQuest(state, how) {
  state.questDone = true;
  state.returning = true;
  const { changes, wolves } = changePassForReturn(state.pass, state.rng);
  state.changes = changes;
  for (const w of wolves) {
    state.enemies.push({ ...w, hp: ENEMIES.wolf.hp, alive: true });
  }
  say(state, how);
  say(state, 'THE PASS HAS CHANGED: ' + changes.join('; ') + '.');
  say(state, state.pass.quest.done + ' Home is the gate (>) in region 1.');
}

function atShrine(state) {
  const s = state.pass.shrine;
  return Math.abs(state.player.x - s.x) + Math.abs(state.player.y - s.y) <= 1;
}

/** Interacting with the shrine (&): relic, curse, or the beast's lair. */
function shrineAction(state) {
  if (state.questDone) { say(state, 'The shrine is quiet now. Home is downhill.'); return; }
  const kind = state.pass.questKind;
  if (kind === 'relic') {
    completeQuest(state, 'You lift the Sun Relic (&) from the shrine. It is warm as a held hand.');
  } else if (kind === 'curse') {
    if (state.gear.salt > 0) {
      state.gear.salt -= 1;
      completeQuest(state, 'You pour salt (S) over the curse-stone (&); it cracks like ice on a lake. Cheap at the price.');
    } else {
      state.hp -= 4;
      say(state, `You break the curse-stone (&) bare-handed; the curse bites back for 4. ${Math.max(0, state.hp)} hp left. (Salt would have made it cheap.)`);
      if (!checkDeath(state)) completeQuest(state, 'The curse is broken, and so, nearly, are you.');
    }
  } else {
    const beast = state.enemies.find((e) => e.kind === 'beast' && e.alive);
    if (beast) openEncounter(state, beast);
    else completeQuest(state, 'The shrine stands empty of its beast.');
  }
}

/** Open the tactical choice panel against an enemy. */
export function openEncounter(state, enemy) {
  const built = encounterOptions(state, enemy);
  state.encounter = { ...built, enemy };
}

function afterChoice(state, fled = false) {
  state.choicesMade += 1;
  state.turn += 1;
  const enc = state.encounter;
  if (enc && enc.enemy && !enc.enemy.alive) {
    state.kills += 1;
    if (enc.enemy.kind === 'beast' && !state.questDone) {
      state.encounter = null;
      completeQuest(state, 'The pass-beast (B) is driven from the shrine, howling down the far side.');
      return;
    }
    state.encounter = null;
  } else if (enc && !enc.enemy) {
    state.encounter = null; // hazard crossed or refused
  } else if (enc && enc.enemy && enc.enemy.alive) {
    // Still facing it: rebuild options with fresh hp numbers.
    const stillAdjacent =
      Math.abs(enc.enemy.x - state.player.x) + Math.abs(enc.enemy.y - state.player.y) <= 1;
    if (stillAdjacent) openEncounter(state, enc.enemy);
    else state.encounter = null;
  }
  // Fleeing buys a breath: the creature does not re-engage the same turn.
  if (!fled && !checkDeath(state)) enemyTurn(state);
  else checkDeath(state);
}

/** Choose option i (0-based) in the open encounter. */
export function choose(state, i) {
  if (!state.encounter || state.over) return;
  const opt = state.encounter.options[i];
  if (!opt) return;
  for (const line of opt.run(state, state.rng)) say(state, line);
  afterChoice(state, /^(Flee|Turn back)/.test(opt.label));
}

function enemyTurn(state) {
  if (state.over || state.encounter) return;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const dist = Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y);
    const wake = state.smokeAlert ? 9 : 5;
    if (dist > wake || dist === 0) continue;
    if (dist === 1) { openEncounter(state, e); return; }
    // One greedy step toward the player, never through rock or hazards.
    const steps = [
      [Math.sign(state.player.x - e.x), 0],
      [0, Math.sign(state.player.y - e.y)],
    ].sort(() => state.rng.next() - 0.5);
    for (const [dx, dy] of steps) {
      const nx = e.x + dx;
      const ny = e.y + dy;
      const t = state.tileAt(nx, ny);
      if (!BLOCKED.has(t) && !HAZARDS.has(t) && t !== '&' &&
          !enemyAt(state, nx, ny) &&
          !(nx === state.player.x && ny === state.player.y)) {
        e.x = nx; e.y = ny;
        break;
      }
    }
    if (Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1) {
      openEncounter(state, e);
      return;
    }
  }
  state.smokeAlert = false;
}

function pickup(state) {
  const item = state.items.find(
    (i) => !i.taken && i.x === state.player.x && i.y === state.player.y);
  if (item) {
    item.taken = true;
    state.gear[item.kind] += 1;
    say(state, `Picked up ${GEAR[item.kind].name} (${GEAR[item.kind].glyph}) — ${GEAR[item.kind].use}.`);
  }
}

/** One keyboard turn: move, bump, wait, eat, or work the shrine. */
export function act(state, action) {
  if (state.over) return;
  if (state.encounter) {
    if (/^[1-9]$/.test(action)) choose(state, Number(action) - 1);
    return;
  }
  const dirs = {
    up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
    k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  };
  if (action === 'eat') {
    if (state.gear.ration > 0 && state.hp < state.maxHp) {
      state.gear.ration -= 1;
      state.hp = Math.min(state.maxHp, state.hp + 4);
      state.turn += 1;
      say(state, `You eat a trail ration (F) and mend to ${state.hp} hp.`);
      enemyTurn(state);
    } else {
      say(state, state.gear.ration > 0 ? 'You are already hale.' : 'No ration (F) to eat.');
    }
    return;
  }
  if (action === 'wait') {
    state.turn += 1;
    say(state, 'You wait, watching the pass breathe.');
    enemyTurn(state);
    return;
  }
  const dir = dirs[action];
  if (!dir) return;
  const nx = state.player.x + dir[0];
  const ny = state.player.y + dir[1];
  const tile = state.tileAt(nx, ny);
  const foe = enemyAt(state, nx, ny);
  if (foe) { openEncounter(state, foe); return; }
  if (tile === '&') { shrineAction(state); state.turn += 1; return; }
  if (HAZARDS.has(tile)) {
    // Gear in hand makes some hazards a free step, not a panel.
    const free =
      (tile === 'O' && state.gear.rope > 0) ||
      (tile === '^' && (state.gear.crampons > 0 || state.gear.axe > 0)) ||
      (tile === '~' && state.gear.rope > 0);
    if (!free) {
      state.encounter = { ...hazardOptions(state, tile, nx, ny), enemy: null };
      return;
    }
    say(state, tile === 'O' ? 'You rope (R) across the chasm.'
      : tile === '^' ? 'Your climbing gear takes the ice wall in stride.'
      : 'You ford on your rope (R) line, dry-shod.');
  }
  if (BLOCKED.has(tile)) {
    say(state, tile === '%'
      ? 'Avalanche rubble (%) blocks the way — find the scree scramble (:).'
      : 'Rock (#) blocks the way.');
    return;
  }
  state.lastSafe = { ...state.player };
  state.player.x = nx;
  state.player.y = ny;
  state.turn += 1;
  // Snow and scree punish bare boots.
  if (tile === '*' && state.gear.crampons === 0 && state.rng.chance(0.25)) {
    state.hp -= 1;
    say(state, `You slip in deep snow (*) without crampons (K): 1 hp. ${Math.max(0, state.hp)} left.`);
    if (checkDeath(state)) return;
  }
  pickup(state);
  if (tile === '>' && state.questDone) {
    endRun(state, true, 'HOME THROUGH THE CHANGED PASS');
    return;
  }
  if (tile === '>' && !state.questDone) {
    say(state, 'Home gate (>). The quest is not done — the mountain still calls.');
  }
  if (atShrine(state) && !state.questDone && state.pass.questKind !== 'beast') {
    say(state, 'The shrine (&) is within reach: bump it to ' +
      (state.pass.questKind === 'relic' ? 'take the relic.' : 'break the curse-stone.'));
  }
  enemyTurn(state);
}
