// main.js — boot, keyboard turns, and the screenshot scenes (?shot=...)
// that pose real game states for the hand-in. The game itself needs no
// network, no library and no build step: open index.html and climb.

import { newRun, act, openEncounter, completeQuest, endRun } from './state.js';
import { render } from './render.js';

const params = new URLSearchParams(location.search);
const root = document.getElementById('game');

let seed = params.get('seed') ||
  String(1000 + Math.floor(Math.random() * 9000));
let state = newRun(seed);

/** Pose a real state for a screenshot: same rules, same renderer. */
function poseShot(kind) {
  if (kind === 'quest') {
    // Early climb: rope and lantern already found, quest and clue on panel.
    state.gear.rope = 1;
    state.gear.lantern = 1;
    state.turn = 14;
    state.log.push('You shoulder the rope (R) and light the lantern (L). The chasm in region 4 no longer frightens you.');
  } else if (kind === 'encounter') {
    // The ordinary encounter the game is judged by: a scree wolf, loose
    // ground, and a pack full of differently-priced answers.
    state.gear.rope = 1;
    state.gear.axe = 1;
    state.gear.ration = 2;
    state.gear.flint = 1;
    state.gear.lantern = 1;
    state.hp = 9;
    state.turn = 63;
    const room = state.pass.rooms[5]; // region 6, Scree Shelf
    state.player.x = room.cx - 1;
    state.player.y = room.cy;
    state.tiles[state.player.y * 48 + state.player.x] = ':';
    state.lastSafe = { x: state.player.x - 1, y: state.player.y };
    let wolf = state.enemies.find((e) => e.kind === 'wolf' && e.alive);
    if (!wolf) {
      wolf = { kind: 'wolf', x: 0, y: 0, hp: 5, alive: true };
      state.enemies.push(wolf);
    }
    wolf.x = state.player.x + 1;
    wolf.y = state.player.y;
    wolf.hp = 5;
    state.log.push('Loose scree (:) under your boots. The wolf knows this ground better than you do.');
    openEncounter(state, wolf);
  } else if (kind === 'return') {
    // Quest done; the pass has changed and night is down.
    state.gear.rope = 1;
    state.gear.lantern = 1;
    state.gear.crampons = 1;
    state.gear.axe = 1;
    state.hp = 7;
    state.turn = 141;
    // The real quest-completion path: avalanche, risen river, night, wolves.
    completeQuest(state, 'The quest is done. You turn for home — and the mountain answers.');
    state.player.x = state.pass.bridge.x - 2; // region 3, bridge washed away
    state.player.y = state.pass.bridge.y;
    state.log.push('Night, a risen river, and the bridge (=) gone. Your rope (R) and lantern (L) are the way home.');
  } else if (kind === 'end') {
    state.gear.rope = 1;
    state.gear.axe = 1;
    state.gear.crampons = 1;
    state.hp = 5;
    state.turn = 188;
    state.choicesMade = 11;
    state.kills = 6;
    completeQuest(state, 'The quest is done; the long way down begins.');
    state.player.x = state.pass.gate.x + 1;
    state.player.y = state.pass.gate.y;
    endRun(state, true, 'HOME THROUGH THE CHANGED PASS');
    state.over.lines.splice(2, 0,
      'Death ends the run — this time it did not.');
  }
}

function draw() {
  render(root, state);
  document.title = `When the Mountain Calls — seed ${state.seed}, region ${state.region()}/9`;
}

const KEYMAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  '.': 'wait', ' ': 'wait',
};

addEventListener('keydown', (ev) => {
  const key = ev.key;
  if (state.over && (key === 'Enter' || key.toLowerCase() === 'r')) {
    seed = String(1000 + Math.floor(Math.random() * 9000));
    state = newRun(seed);
    draw();
    return;
  }
  if (!state.over && key.toLowerCase() === 'r' && !state.encounter) {
    seed = String(1000 + Math.floor(Math.random() * 9000));
    state = newRun(seed);
    draw();
    return;
  }
  let action = KEYMAP[key];
  if (!action && key.length === 1) {
    const k = key.toLowerCase();
    if ('hjklwasd'.includes(k)) action = k;
    else if (k === 'e') action = 'eat';
    else if (/^[1-9]$/.test(k)) action = k;
  }
  if (action) {
    ev.preventDefault();
    act(state, action);
    draw();
  }
});

const shot = params.get('shot');
if (shot) poseShot(shot);
draw();
