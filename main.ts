// Hands the game in. It copies game/ and screenshots/ from beside this file into the output directory
// (/output inside the grader, MAKEFUN_OUTPUT_DIR outside it) and writes dossier.json there with the
// kit's vendored make.fun library. The scorer rebuilds that dossier from the same files with the same
// library and compares the two byte for byte, so the caps below are the scorer's own and nothing else
// is written beside the game, its screenshots and the dossier.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DossierError, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's own caps (its gate.json): only text_max_bytes shapes the bytes, the rest only refuse. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// A previous run's tree would otherwise be handed in beside this one.
for (const tree of ['game', 'screenshots']) {
  rmSync(join(out, tree), { recursive: true, force: true });
}
mkdirSync(out, { recursive: true });

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written: ${Buffer.byteLength(dossier)} bytes`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
