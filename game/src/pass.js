// pass.js — generates the seeded mountain pass: nine connected regions in a
// 3x3 snake (1 Pinegate low in the west, 9 the summit shrine), one quest,
// a true clue, gear placed before the danger it answers, and the changes
// that strike the pass on the way back down.

import { makeRng } from './rng.js';

export const W = 48;
export const H = 24;
const COLS = 3;
const ROWS = 3;
const RW = W / COLS; // 16
const RH = H / ROWS; // 8

// Region numbers follow the climbing path, snaking up the mountain.
const PATH = [
  [0, 2], [1, 2], [2, 2], // 1 2 3  low
  [2, 1], [1, 1], [0, 1], // 4 5 6  middle
  [0, 0], [1, 0], [2, 0], // 7 8 9  high
];

export const REGION_NAMES = [
  'Pinegate', 'Goat Hollow', 'Riverbend',
  'Chasm Steps', 'Lantern Cave', 'Scree Shelf',
  'Ice Wall', 'Mist Teeth', 'Summit Shrine',
];

// Terrain flavour scattered in each region's room.
const FLAVOUR = [
  ['t', 't', '.'], ['t', ':', '.'], ['~', 't', '.'],
  [':', ':', '.'], ['.', '.', ':'], [':', '*', '.'],
  ['*', '*', '.'], ['*', ':', '.'], ['*', '.', '.'],
];

export const QUESTS = {
  relic: {
    title: 'RECOVER THE RELIC',
    goal: 'Take the Sun Relic (&) from the Summit Shrine, region 9, and carry it home to the gate (>) in region 1.',
    done: 'Relic in your pack. Now get home alive.',
  },
  curse: {
    title: 'BREAK THE CURSE',
    goal: 'Break the curse-stone (&) at the Summit Shrine, region 9 — salt (S) makes it cheap — then return home to the gate (>) in region 1.',
    done: 'The curse is broken. Now get home alive.',
  },
  beast: {
    title: 'DRIVE OUT THE BEAST',
    goal: 'Drive the pass-beast (B) from the Summit Shrine, region 9 — fire, salt or an ice axe all argue well — then return home to the gate (>) in region 1.',
    done: 'The beast is driven out. Now get home alive.',
  },
};

export const GEAR = {
  rope:    { glyph: 'R', name: 'rope',       use: 'cross chasms, snare beasts, re-rig bridges' },
  axe:     { glyph: 'X', name: 'ice axe',    use: 'climb ice, +damage, shove on bridges' },
  lantern: { glyph: 'L', name: 'lantern',    use: 'see in cave and night, bats shy from it' },
  salt:    { glyph: 'S', name: 'salt pouch', use: 'repels wraiths, breaks curses cheap' },
  crampons:{ glyph: 'K', name: 'crampons',   use: 'walk ice and snow without sliding' },
  ration:  { glyph: 'F', name: 'trail ration', use: 'eat to heal, or throw to hungry things' },
  flint:   { glyph: 'I', name: 'flint & tinder', use: 'light fires that scatter wolves and beasts' },
};

// Which regions each piece of gear may lie in: always before its danger.
const GEAR_REGIONS = {
  rope: [2, 3], lantern: [2, 3], ration: [2, 5],
  crampons: [5, 6], flint: [5, 6], axe: [6, 7], salt: [6, 7],
};

const ENEMY_BY_REGION = {
  2: ['goat', 'wolf'], 3: ['wolf', 'goat'], 4: ['goat', 'wolf'],
  5: ['bat', 'bat'], 6: ['wolf', 'goat'], 7: ['wolf', 'bat'],
  8: ['wraith', 'wolf'],
};

const idx = (x, y) => y * W + x;
export const regionAt = (x, y) => {
  const cx = Math.min(COLS - 1, Math.floor(x / RW));
  const cy = Math.min(ROWS - 1, Math.floor(y / RH));
  return PATH.findIndex(([px, py]) => px === cx && py === cy) + 1;
};
const regionRect = (n) => {
  const [cx, cy] = PATH[n - 1];
  return { x0: cx * RW, y0: cy * RH, x1: cx * RW + RW - 1, y1: cy * RH + RH - 1 };
};

function carveRoom(tiles, rng, n) {
  const r = regionRect(n);
  const insetX = rng.int(1, 3);
  const insetY = rng.int(1, 2);
  const room = {
    x0: r.x0 + insetX, x1: r.x1 - rng.int(1, 3),
    y0: r.y0 + insetY, y1: r.y1 - rng.int(1, 2),
  };
  for (let y = room.y0; y <= room.y1; y++) {
    for (let x = room.x0; x <= room.x1; x++) {
      tiles[idx(x, y)] = rng.chance(0.22) ? rng.pick(FLAVOUR[n - 1]) : '.';
    }
  }
  room.cx = Math.floor((room.x0 + room.x1) / 2);
  room.cy = Math.floor((room.y0 + room.y1) / 2);
  return room;
}

function carveCorridor(tiles, rng, a, b) {
  let { x, y } = a;
  const horizontalFirst = rng.chance(0.5);
  // A corridor is a walked path: it clears pine and flavour alike, so the
  // nine regions are always connected (hazards are laid over it afterwards
  // and are costly to cross, never impossible).
  const stepX = () => { while (x !== b.x) { x += Math.sign(b.x - x); tiles[idx(x, y)] = '.'; } };
  const stepY = () => { while (y !== b.y) { y += Math.sign(b.y - y); tiles[idx(x, y)] = '.'; } };
  if (horizontalFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
}

/** Build the whole pass for a seed. Pure and deterministic. */
export function generatePass(seedText) {
  const rng = makeRng('pass:' + seedText);
  const tiles = new Array(W * H).fill('#');
  const rooms = [];
  for (let n = 1; n <= 9; n++) rooms.push(carveRoom(tiles, rng, n));
  // The climbing path, plus two loop shortcuts so fleeing has somewhere to go.
  for (let n = 1; n < 9; n++) {
    carveCorridor(tiles, rng,
      { x: rooms[n - 1].cx, y: rooms[n - 1].cy },
      { x: rooms[n].cx, y: rooms[n].cy });
  }
  carveCorridor(tiles, rng, { x: rooms[1].cx, y: rooms[1].cy }, { x: rooms[4].cx, y: rooms[4].cy });
  carveCorridor(tiles, rng, { x: rooms[5].cx, y: rooms[5].cy }, { x: rooms[8].cx, y: rooms[8].cy });

  const freeIn = (n, avoid = []) => {
    const room = rooms[n - 1];
    for (let tries = 0; tries < 200; tries++) {
      const x = rng.int(room.x0, room.x1);
      const y = rng.int(room.y0, room.y1);
      const t = tiles[idx(x, y)];
      if ((t === '.' || t === ':' || t === '*') &&
          !avoid.some((p) => p.x === x && p.y === y)) return { x, y };
    }
    return { x: room.cx, y: room.cy };
  };

  // Fixed landmarks: home gate west of region 1, shrine in region 9.
  const start = { x: rooms[0].x0 + 1, y: rooms[0].cy };
  const gate = { x: rooms[0].x0, y: rooms[0].cy };
  tiles[idx(gate.x, gate.y)] = '>';
  tiles[idx(start.x, start.y)] = '.';
  // Never let flavour pines pen the player in at the gate.
  for (const [dx, dy] of [[1, 0], [0, 1], [0, -1], [1, 1], [1, -1]]) {
    const x = start.x + dx;
    const y = start.y + dy;
    if (tiles[idx(x, y)] === 't') tiles[idx(x, y)] = '.';
  }
  const shrine = { x: rooms[8].cx, y: rooms[8].y0 };
  tiles[idx(shrine.x, shrine.y)] = '&';

  // Dangers the gear answers: a chasm band in 4, an ice wall in 7,
  // a river with one bridge in 3, curse-mist in 8.
  const chasm = [];
  const r4 = rooms[3];
  for (let y = r4.y0; y <= r4.y1; y++) {
    if (tiles[idx(r4.cx, y)] !== '#') { tiles[idx(r4.cx, y)] = 'O'; chasm.push({ x: r4.cx, y }); }
  }
  const r3 = rooms[2];
  const bridge = { x: r3.cx, y: r3.cy };
  for (let y = r3.y0; y <= r3.y1; y++) {
    if (tiles[idx(r3.cx, y)] !== '#') tiles[idx(r3.cx, y)] = '~';
  }
  tiles[idx(bridge.x, bridge.y)] = '=';
  const r7 = rooms[6];
  for (let y = r7.y0; y <= r7.y1; y++) {
    if (tiles[idx(r7.cx, y)] !== '#') tiles[idx(r7.cx, y)] = '^';
  }
  // Keep one scramble gap in the ice wall so the pass is never impossible:
  // crossing it without crampons or axe costs blood instead of ending the run.
  tiles[idx(r7.cx, r7.cy)] = '^';

  // Quest: the seed chooses exactly one.
  const questKind = rng.pick(['relic', 'curse', 'beast']);

  // Gear: placed in its regions, remembered for the true clue.
  const taken = [start, gate, shrine];
  const gearSpawns = [];
  const gearRegion = {};
  for (const [kind, regions] of Object.entries(GEAR_REGIONS)) {
    const n = rng.pick(regions);
    const spot = freeIn(n, taken);
    taken.push(spot);
    gearSpawns.push({ kind, ...spot });
    gearRegion[kind] = n;
  }
  // A second ration, because wolves are negotiable.
  const extra = freeIn(rng.pick([3, 6]), taken);
  gearSpawns.push({ kind: 'ration', ...extra });

  // Ordinary enemies, one or two per wild region.
  const enemySpawns = [];
  for (let n = 2; n <= 8; n++) {
    const count = rng.int(1, 2);
    for (let i = 0; i < count; i++) {
      const spot = freeIn(n, taken);
      taken.push(spot);
      enemySpawns.push({ kind: rng.pick(ENEMY_BY_REGION[n]), ...spot });
    }
  }
  if (questKind === 'beast') {
    enemySpawns.push({ kind: 'beast', x: shrine.x + 2, y: shrine.y + 1 });
    tiles[idx(shrine.x + 2, shrine.y + 1)] = '.';
  }

  // Gear and creatures must be reachable: clear pines boxing them in.
  for (const spot of [...gearSpawns, ...enemySpawns]) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = spot.x + dx;
      const y = spot.y + dy;
      if (x >= 0 && y >= 0 && x < W && y < H && tiles[idx(x, y)] === 't') {
        tiles[idx(x, y)] = '.';
      }
    }
  }

  // The clue is always true: it names real gear in its real region.
  const keyGear = questKind === 'curse' ? 'salt' : questKind === 'beast' ? 'axe' : 'rope';
  const clue =
    `True clue: the ${GEAR[keyGear].name} (${GEAR[keyGear].glyph}) lies in region ` +
    `${gearRegion[keyGear]}, ${REGION_NAMES[gearRegion[keyGear] - 1]}. ` +
    `A chasm (O) bars region 4 — rope crosses it. Ice (^) bars region 7 — crampons (K) or an axe (X) climb it.`;

  return {
    seed: String(seedText), tiles, rooms, start, gate, shrine, bridge, chasm,
    questKind, quest: QUESTS[questKind], clue, gearSpawns, gearRegion, enemySpawns,
  };
}

/**
 * The return journey: once the quest is done the pass changes under you.
 * Avalanche rubble chokes region 6, the river rises and takes the bridge,
 * night falls, and hungry wolves come down to the low regions.
 * Mutates the tile array; returns the list of changes for the banner.
 */
export function changePassForReturn(pass, rng) {
  const { tiles, rooms, bridge } = pass;
  const changes = [];
  // Avalanche: rubble across region 6's room, leaving a scree scramble.
  const r6 = rooms[5];
  for (let y = r6.y0; y <= r6.y1; y++) {
    const t = tiles[idx(r6.cx, y)];
    if (t !== '#') tiles[idx(r6.cx, y)] = y === r6.cy ? ':' : '%';
  }
  changes.push('an avalanche has choked region 6, Scree Shelf, with rubble (%)');
  // The river rises: the bridge is gone unless you re-rig it with rope.
  if (tiles[idx(bridge.x, bridge.y)] === '=') {
    tiles[idx(bridge.x, bridge.y)] = '~';
    changes.push('the river has risen and taken the bridge (=) in region 3');
  }
  // Scree slide in region 4 narrows the chasm crossing to one ledge.
  const r4 = rooms[3];
  for (let y = r4.y0; y <= r4.y1; y++) {
    if (tiles[idx(r4.cx, y)] === 'O' && y !== r4.cy) tiles[idx(r4.cx, y)] = '%';
  }
  changes.push('a scree slide has filled all but one ledge of the chasm (O) in region 4');
  changes.push('night has fallen — you see less far without a lantern (L)');
  changes.push('hungry wolves (w) have come down to regions 2 and 5');
  const wolves = [];
  for (const n of [2, 5]) {
    const room = rooms[n - 1];
    for (let tries = 0; tries < 100; tries++) {
      const x = rng.int(room.x0, room.x1);
      const y = rng.int(room.y0, room.y1);
      if (tiles[idx(x, y)] === '.') { wolves.push({ kind: 'wolf', x, y }); break; }
    }
  }
  return { changes, wolves };
}
