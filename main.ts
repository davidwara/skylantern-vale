// Skylantern Vale — Dawn Courier (Node 22, standard library only).
// An original flight game: pilot the lantern-lit mail plane MV-3 "Mothlight"
// over a terraced dawn valley, thread glowing lantern rings village to
// village, manage throttle, fuel, hull, wind and thermals, then land on the
// Valefield grass runway. Five campaign sorties, a Lantern Trial time attack,
// free flight and a daily circuit; chase, cockpit and tower cameras;
// synthesised engine, wind, chimes and dawn music; keyboard and mouse.
// The game is this directory's game/ folder — plain static files a desktop
// browser loads offline, no library and no network request. This program
// hands it in: it copies game/ and screenshots/ to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Screenshots: title, ring run in chase view, cockpit final
// approach, sortie debrief.
//
// File map: game/index.html + game/style.css; game/src/config.js (sorties,
// palette, tuning), world.js (terrain, river, villages, ring circuits),
// flight.js (flight model, landings, scoring), render.js (perspective
// renderer, the Mothlight herself), hud.js (instruments and screens),
// audio.js (synthesised sound), input.js, shots.js (screenshot scenes),
// main.js (state machine and loop). Serve locally with `node serve.ts`.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Skylantern Vale dossier written (${dossier.length} bytes) to`, join(out, 'dossier.json'));
} catch (err) {
  if (err instanceof DossierError) {
    console.error('Dossier refused:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
