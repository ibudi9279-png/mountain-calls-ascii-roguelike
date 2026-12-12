// main.ts — hand-in for "When the Mountain Calls", an original ASCII
// roguelike (Node 22, standard library only, no network).
//
// The entry is the game as static files under game/ (open game/index.html
// in desktop Chrome; it plays offline), 4 screenshots under screenshots/
// (first by name is the cover), and the dossier.json that make.fun's own
// game library builds from them. This program copies game/ and
// screenshots/ beside this file into the output directory and writes the
// dossier with the vendored library, unchanged, so the gate rebuilding it
// gets the same bytes.
//
// Locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:  node serve.ts   (then http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: 4 screenshots of at most 256 KiB, game/ at most 993
// files and 48 MiB, paths at most 1000 bytes, dossier source text capped
// at 160 KiB. Passing the same caps the scorer uses keeps the dossier
// byte-identical to the gate's rebuild.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
}

try {
  handIn();
  console.log('handed in: game/, screenshots/ and dossier.json written to ' + out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: dossier refused: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
