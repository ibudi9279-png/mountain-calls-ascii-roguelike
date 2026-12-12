// encounters.js — the heart of the game: every ordinary encounter is a real
// tactical choice. Options are built from the gear you carry, the terrain
// you stand on and the creature in front of you, and every option shows its
// odds and its price before you commit. Fighting is only ever one of them.

export const ENEMIES = {
  wolf:   { glyph: 'w', name: 'scree wolf',  hp: 5,  bite: 2, note: 'fast on scree (:), hates fire and thrown food' },
  goat:   { glyph: 'g', name: 'rock goat',   hp: 6,  bite: 2, note: 'charges downhill; shove it on a bridge or ledge' },
  bat:    { glyph: 'b', name: 'cave bat',    hp: 3,  bite: 1, note: 'shies from lantern light; hard to hit in the dark' },
  wraith: { glyph: 'W', name: 'mist wraith', hp: 7,  bite: 3, note: 'salt (S) unravels it; steel barely bites' },
  troll:  { glyph: 'T', name: 'bridge troll', hp: 9, bite: 3, note: 'wants a toll; a bridge (=) is a fine place to shove' },
  beast:  { glyph: 'B', name: 'pass-beast',  hp: 14, bite: 4, note: 'fire, salt and an ice axe all argue well' },
};

/** Terrain the fight happens on, read from the tile under the player. */
export function terrainOf(tile) {
  switch (tile) {
    case ':': return { name: 'loose scree', fight: -10, flee: 'slide', note: 'scree (:) slips underfoot: -10% to hit, fleeing slides you downhill' };
    case '*': return { name: 'deep snow', fight: -5, flee: 'slow', note: 'snow (*) drags at your boots: -5% to hit unless you wear crampons (K)' };
    case '=': return { name: 'narrow bridge', fight: 0, flee: 'ok', note: 'the bridge (=) is one boot wide: a shove ends fights here' };
    case '~': return { name: 'the river', fight: -15, flee: 'wet', note: 'fighting in the river (~): -15% to hit, and gear gets wet' };
    case '^': return { name: 'ice wall', fight: -10, flee: 'fall', note: 'on ice (^) every swing risks a fall' };
    case 't': return { name: 'pine cover', fight: 10, flee: 'ok', note: 'pines (t) break its charge: +10% to hit from cover' };
    default: return { name: 'firm path', fight: 5, flee: 'ok', note: 'firm path underfoot: +5% to hit, room to dodge' };
  }
}

const has = (state, kind) => (state.gear[kind] || 0) > 0;

/**
 * Build the choice list for meeting `enemy` where the player stands.
 * Each option: { label, detail, run(state, rng) -> log lines }.
 * run() mutates state (hp, gear, enemy hp/alive, player position on flee)
 * and returns what happened; state.js handles death and quest completion.
 */
export function encounterOptions(state, enemy) {
  const spec = ENEMIES[enemy.kind];
  const ground = terrainOf(state.tileAt(state.player.x, state.player.y));
  const opts = [];

  // --- Fight: odds and damage spelled out, gear and terrain included. ---
  let hit = 70 + ground.fight;
  let dmg = 2;
  let weapon = 'your staff';
  if (has(state, 'axe')) { hit += 10; dmg = 4; weapon = 'your ice axe (X)'; }
  if (enemy.kind === 'wraith' && !has(state, 'salt')) { hit -= 25; dmg = 1; }
  if (enemy.kind === 'bat' && !has(state, 'lantern')) hit -= 20;
  if (ground.name === 'deep snow' && has(state, 'crampons')) hit += 5;
  hit = Math.max(15, Math.min(95, hit));
  opts.push({
    label: `Fight with ${weapon}`,
    detail: `${hit}% to hit for ${dmg} dmg (it has ${enemy.hp} hp); if it lives it bites for ${spec.bite}. ${ground.note}.`,
    run(s, rng) {
      const lines = [];
      if (rng.chance(hit / 100)) {
        enemy.hp -= dmg;
        lines.push(`You hit the ${spec.name} for ${dmg}. (${Math.max(0, enemy.hp)} hp left)`);
      } else {
        lines.push(`You swing at the ${spec.name} and miss on the ${ground.name}.`);
      }
      if (enemy.hp > 0) {
        s.hp -= spec.bite;
        lines.push(`The ${spec.name} bites you for ${spec.bite}. You have ${Math.max(0, s.hp)} hp.`);
      } else {
        enemy.alive = false;
        lines.push(`The ${spec.name} is down. The path is yours.`);
      }
      return lines;
    },
  });

  // --- Shove: terrain decides whether this is brilliant or useless. ---
  if (ground.name === 'narrow bridge' || ground.name === 'loose scree' || ground.name === 'ice wall') {
    const odds = ground.name === 'narrow bridge' ? 85 : 60;
    opts.push({
      label: `Shove it off the ${ground.name}`,
      detail: `${odds}% it falls and the fight ends free; fail and it bites for ${spec.bite} while you stagger.`,
      run(s, rng) {
        if (rng.chance(odds / 100)) {
          enemy.alive = false;
          return [`One hard shove — the ${spec.name} goes over the edge. No blood, no gear spent.`];
        }
        s.hp -= spec.bite;
        return [`It braces and bites you for ${spec.bite} as you stagger. ${Math.max(0, s.hp)} hp left.`];
      },
    });
  }

  // --- Gear answers, each with its real cost. ---
  if (has(state, 'rope') && enemy.kind !== 'wraith') {
    opts.push({
      label: 'Spend your rope (R) to snare it',
      detail: 'Certain and bloodless — but the rope is gone, and the chasm (O) in region 4 and the risen river both want one.',
      run(s) {
        s.gear.rope -= 1;
        enemy.alive = false;
        return [`You snare the ${spec.name} and tie it off to a pine. Rope spent; path clear.`];
      },
    });
  }
  if (has(state, 'ration') && (enemy.kind === 'wolf' || enemy.kind === 'beast' || enemy.kind === 'troll')) {
    opts.push({
      label: 'Throw a trail ration (F)',
      detail: enemy.kind === 'troll'
        ? 'The toll it actually wants. It leaves fed; you lose the ration you could have eaten to heal 4.'
        : 'It goes for the food, not you. Certain — but that ration was 4 hp of healing in your pack.',
      run(s) {
        s.gear.ration -= 1;
        enemy.alive = false;
        return [`The ${spec.name} takes the ration and lets you pass. Bellies beat battles.`];
      },
    });
  }
  if (has(state, 'flint') && (enemy.kind === 'wolf' || enemy.kind === 'beast' || enemy.kind === 'bat')) {
    opts.push({
      label: 'Light a fire with flint & tinder (I)',
      detail: 'Scatters it for good and costs no blood — but the tinder is spent, and smoke tells the whole pass where you are (next region wakes).',
      run(s) {
        s.gear.flint -= 1;
        enemy.alive = false;
        s.smokeAlert = true;
        return [`Fire blooms; the ${spec.name} flees the light. Smoke rises — something uphill has noticed.`];
      },
    });
  }
  if (has(state, 'salt') && (enemy.kind === 'wraith' || enemy.kind === 'beast')) {
    opts.push({
      label: 'Throw a handful of salt (S)',
      detail: enemy.kind === 'wraith'
        ? 'Unravels a wraith outright. Spends the salt that would break the curse cheap at the shrine.'
        : 'Burns its nose and drives it off the shrine. Spends your salt pouch.',
      run(s) {
        s.gear.salt -= 1;
        enemy.alive = false;
        return [`Salt hisses on the ${spec.name}; it recoils and is gone. Path clear.`];
      },
    });
  }
  if (has(state, 'lantern') && enemy.kind === 'bat') {
    opts.push({
      label: 'Raise the lantern (L) and walk past',
      detail: 'Bats shy from steady light. Free, certain, nothing spent — the lantern earns its keep.',
      run() {
        enemy.alive = false;
        return ['You raise the lantern; the bat wheels away into the cave dark.'];
      },
    });
  }

  // --- Flee: always there, never quite free. ---
  const fleeCost = ground.flee === 'slide' ? 'you slide downhill and lose 1 hp to the scree'
    : ground.flee === 'fall' ? 'you may fall on the ice for 2 hp'
    : ground.flee === 'wet' ? 'you come out soaked and lose a ration to the river, if you carry one'
    : 'it keeps the path and will be waiting when you return';
  opts.push({
    label: 'Flee back the way you came',
    detail: `No fight now, but ${fleeCost}.`,
    run(s, rng) {
      const lines = [`You back away from the ${spec.name}. It watches you go.`];
      if (ground.flee === 'slide') { s.hp -= 1; lines.push(`The scree slides; you bark your shin for 1. ${Math.max(0, s.hp)} hp left.`); }
      if (ground.flee === 'fall' && rng.chance(0.6)) { s.hp -= 2; lines.push(`You fall hard on the ice for 2. ${Math.max(0, s.hp)} hp left.`); }
      if (ground.flee === 'wet' && has(s, 'ration')) { s.gear.ration -= 1; lines.push('The river takes a ration from your pack.'); }
      s.player.x = s.lastSafe.x;
      s.player.y = s.lastSafe.y;
      return lines;
    },
  });

  return { title: `A ${spec.name} (${spec.glyph}) blocks the ${ground.name}!`, note: spec.note, options: opts };
}

/** Hazard choices: chasm, ice wall, risen river. Same shape as encounters. */
export function hazardOptions(state, tile, x, y) {
  const opts = [];
  if (tile === 'O') {
    if (has(state, 'rope')) opts.push({
      label: 'Rope (R) across the chasm',
      detail: 'Safe and you keep the rope — one careful turn on the line.',
      run(s) { s.player.x = x; s.player.y = y; return ['You rope across the chasm, hand over hand.']; },
    });
    opts.push({
      label: 'Climb down and up the far side',
      detail: 'No gear needed; the rocks take 3 hp and a long turn.',
      run(s) { s.hp -= 3; s.player.x = x; s.player.y = y; return [`You climb the chasm walls, bleeding 3 hp. ${Math.max(0, s.hp)} hp left.`]; },
    });
    opts.push({
      label: 'Leap it',
      detail: '55% clean across; fail and the fall costs 4 hp and leaves you on this side.',
      run(s, rng) {
        if (rng.chance(0.55)) { s.player.x = x; s.player.y = y; return ['You leap the chasm and land rolling. Clean!']; }
        s.hp -= 4; return [`You fall short and haul yourself back up, 4 hp poorer. ${Math.max(0, s.hp)} hp left.`];
      },
    });
  } else if (tile === '^') {
    if (has(state, 'crampons') || has(state, 'axe')) opts.push({
      label: has(state, 'crampons') ? 'Walk the ice on crampons (K)' : 'Cut steps with the ice axe (X)',
      detail: 'The gear you carried up earns its weight: safe, free, one turn.',
      run(s) { s.player.x = x; s.player.y = y; return ['You cross the ice wall like a road.']; },
    });
    opts.push({
      label: 'Scramble up bare-handed',
      detail: '70% over the top; fail and you slide back down for 2 hp.',
      run(s, rng) {
        if (rng.chance(0.7)) { s.player.x = x; s.player.y = y; return ['Fingernails and stubbornness get you over the ice.']; }
        s.hp -= 2; return [`You slide back down the ice, 2 hp poorer. ${Math.max(0, s.hp)} hp left.`];
      },
    });
  } else if (tile === '~') {
    if (has(state, 'rope')) opts.push({
      label: 'Rope (R) a line and ford safely',
      detail: 'Safe, dry, you keep the rope. This is what it was for.',
      run(s) { s.player.x = x; s.player.y = y; return ['You ford the river on your rope line, dry-shod.']; },
    });
    if (has(state, 'crampons')) opts.push({
      label: 'Pick across the rocks on crampons (K)',
      detail: '80% dry; fail and the current takes 2 hp of skin off you.',
      run(s, rng) {
        if (rng.chance(0.8)) { s.player.x = x; s.player.y = y; return ['Crampons bite wet rock; you cross dry.']; }
        s.hp -= 2; s.player.x = x; s.player.y = y; return [`You slip mid-river and claw out, 2 hp poorer. ${Math.max(0, s.hp)} hp left.`];
      },
    });
    opts.push({
      label: 'Swim it',
      detail: 'You will make it — cold and battered for 2 hp, and a ration spoils if you carry one.',
      run(s) {
        s.hp -= 2; s.player.x = x; s.player.y = y;
        const lines = [`You swim the risen river, 2 hp poorer. ${Math.max(0, s.hp)} hp left.`];
        if (has(s, 'ration')) { s.gear.ration -= 1; lines.push('A ration is ruined by the water.'); }
        return lines;
      },
    });
  }
  opts.push({
    label: 'Turn back',
    detail: 'Keep your blood and gear; find another way, or come back better equipped.',
    run() { return ['You turn back from the hazard. The mountain waits.']; },
  });
  const names = { O: 'A chasm (O) cuts the path!', '^': 'An ice wall (^) bars the way!', '~': 'The river (~) runs high and fast!' };
  return { title: names[tile], note: 'Gear you found in the pass is what gets you past this.', options: opts };
}
