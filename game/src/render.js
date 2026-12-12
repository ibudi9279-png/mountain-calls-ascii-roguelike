// render.js — draws the pass as coloured ASCII and the side panel that
// names the seed, region, quest, clue and gear, so the whole run reads
// at a glance. Pure DOM building from state; no game rules live here.

import { W, H, GEAR, REGION_NAMES, regionAt } from './pass.js';
import { ENEMIES } from './encounters.js';
import { sightRadius } from './state.js';

const TILE_CLASS = {
  '#': 'rock', '.': 'path', 't': 'pine', '~': 'river', '=': 'bridge',
  ':': 'scree', '*': 'snow', '%': 'rubble', '^': 'ice', 'O': 'chasm',
  '>': 'gate', '&': 'shrine',
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function mapHtml(state) {
  const radius = sightRadius(state);
  const items = new Map(state.items.filter((i) => !i.taken)
    .map((i) => [`${i.x},${i.y}`, i]));
  const foes = new Map(state.enemies.filter((e) => e.alive)
    .map((e) => [`${e.x},${e.y}`, e]));
  const rows = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      const dist = Math.max(Math.abs(x - state.player.x), Math.abs(y - state.player.y));
      const dim = dist > radius ? ' dim' : '';
      const region = regionAt(x, y);
      const tint = region % 2 === 0 ? ' alt' : '';
      let glyph;
      let cls;
      if (x === state.player.x && y === state.player.y) {
        glyph = '@'; cls = 'player';
      } else if (foes.has(`${x},${y}`)) {
        const e = foes.get(`${x},${y}`);
        glyph = ENEMIES[e.kind].glyph;
        cls = e.kind === 'beast' ? 'beast' : 'foe';
      } else if (items.has(`${x},${y}`)) {
        glyph = GEAR[items.get(`${x},${y}`).kind].glyph;
        cls = 'gear';
      } else {
        const tile = state.tileAt(x, y);
        glyph = tile;
        cls = TILE_CLASS[tile] || 'path';
        // Stamp each region's number on its top-left rock so the nine
        // connected regions read straight off the map.
        const rx = (x % 16 === 0) && (y % 8 === 0);
        if (rx && tile === '#') { glyph = String(region); cls = 'region-num'; }
      }
      row += `<span class="${cls}${tint}${dim}">${esc(glyph)}</span>`;
    }
    rows.push(row);
  }
  return rows.join('\n');
}

function gearHtml(state) {
  const rows = Object.entries(GEAR).map(([kind, g]) => {
    const n = state.gear[kind] || 0;
    const cls = n > 0 ? 'have' : 'lack';
    return `<div class="gear-row ${cls}"><b>${g.glyph}</b> ${g.name}` +
      `${n > 1 ? ' x' + n : ''} <span>${n > 0 ? g.use : 'not found yet'}</span></div>`;
  });
  return rows.join('');
}

function passStripHtml(state) {
  const here = state.region();
  const cells = REGION_NAMES.map((name, i) => {
    const n = i + 1;
    const cls = n === here ? 'here' : n === 9 ? 'summit' : n === 1 ? 'home' : '';
    const mark = n === here ? '@' : n === 9 ? '&' : n === 1 ? '>' : '·';
    return `<span class="pass-cell ${cls}">${n} ${mark}</span>`;
  });
  return cells.join('<span class="pass-arrow">→</span>');
}

function panelHtml(state) {
  const region = state.region();
  const hearts = '█'.repeat(Math.max(0, state.hp)) +
    '░'.repeat(Math.max(0, state.maxHp - state.hp));
  const phase = state.over ? (state.over.won ? 'HOME' : 'DEAD')
    : state.returning ? 'RETURN — PASS CHANGED' : 'THE CLIMB';
  return `
  <div class="panel-head">
    <div><span class="label">SEED</span> <b>${esc(state.seed)}</b></div>
    <div><span class="label">REGION</span> <b>${region} / 9 · ${REGION_NAMES[region - 1]}</b></div>
    <div><span class="label">TURN</span> <b>${state.turn}</b>
         <span class="label">PHASE</span> <b>${phase}</b></div>
    <div><span class="label">HP</span> <span class="hearts">${hearts}</span> <b>${state.hp}/${state.maxHp}</b></div>
  </div>
  <div class="quest">
    <div class="label">QUEST — ${state.pass.quest.title}${state.questDone ? ' ✓ DONE' : ''}</div>
    <p>${esc(state.pass.quest.goal)}</p>
    <p class="clue">${esc(state.pass.clue)}</p>
  </div>
  <div class="pass-strip"><span class="label">THE PASS</span> ${passStripHtml(state)}
    <div class="pass-names">1 Pinegate → 2 Goat Hollow → 3 Riverbend → 4 Chasm Steps → 5 Lantern Cave → 6 Scree Shelf → 7 Ice Wall → 8 Mist Teeth → 9 Summit Shrine</div>
  </div>
  <div class="gear"><div class="label">GEAR YOU CARRY — it decides your options</div>${gearHtml(state)}</div>
  <div class="legend"><span class="label">LEGEND</span>
    @ you · w wolf · g goat · b bat · W wraith · T troll · B beast ·
    O chasm · ^ ice · ~ river · = bridge · % rubble · : scree · * snow · t pine · &amp; shrine · &gt; home gate</div>`;
}

function bottomHtml(state) {
  if (state.encounter) {
    const enc = state.encounter;
    const opts = enc.options.map((o, i) =>
      `<div class="option"><b>[${i + 1}] ${esc(o.label)}</b><span>${esc(o.detail)}</span></div>`,
    ).join('');
    return `<div class="encounter">
      <div class="encounter-title">⚔ ${esc(enc.title)} <span>${esc(enc.note)} — press a number key. Every choice has a price; pick yours.</span></div>
      <div class="options">${opts}</div>
    </div>`;
  }
  const lines = state.log.slice(-4).map((l) => `<div>${esc(l)}</div>`).join('');
  return `<div class="log">${lines}</div>`;
}

function endHtml(state) {
  if (!state.over) return '';
  const lines = state.over.lines.map((l) => `<p>${esc(l)}</p>`).join('');
  return `<div class="end ${state.over.won ? 'won' : 'dead'}">
    <h2>${esc(state.over.headline)}</h2>${lines}</div>`;
}

/** Render the whole screen into the root element. */
export function render(root, state) {
  root.innerHTML = `
  <header>
    <h1>WHEN THE MOUNTAIN CALLS</h1>
    <div class="sub">an ASCII roguelike — nine regions, one quest, gear decides</div>
  </header>
  <main>
    <section class="map-wrap"><pre class="map">${mapHtml(state)}</pre>${endHtml(state)}</section>
    <aside class="panel">${panelHtml(state)}</aside>
  </main>
  <section class="bottom">${bottomHtml(state)}</section>
  <footer>
    <span>Art: original ASCII drawn in code by the maker — no external assets, nothing borrowed.</span>
    <span class="keys">Arrows / WASD / HJKL move · bump to face a creature · 1–6 choose · E eat ration · . wait · R new seed</span>
  </footer>`;
}
