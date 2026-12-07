// Ember League entry program: hand the game in.
//
// The playable game is the static site under game/ (index.html and its ES
// modules; no build step, no network). Running this program copies game/
// and screenshots/ into the output directory and writes dossier.json there
// with the vendored make.fun library — that dossier is what the judge reads.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts, then http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps for this bounty: text_max_bytes shapes the dossier text; the others
// make a local run refuse anything the gate would refuse, before submission.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

copyInto(join(here, 'game'), join(outDir, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyInto(join(here, 'screenshots'), join(outDir, 'screenshots'));
} else {
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  for (const problem of listProblems(outDir)) console.error(`  ${problem}`);
  process.exitCode = 1;
}

// buildDossier stops at the first refusal it meets. This walk reports every
// cap breach at once — entry count, byte total, over-long paths, a missing
// or oversized index.html, and screenshot count/size problems — so one local
// run shows the whole list. It reads only listings and file sizes.
function listProblems(dir: string): string[] {
  const problems: string[] = [];
  let entries = 0;
  let bytes = 0;
  const walk = (at: string, rel: string): void => {
    let listing;
    try {
      listing = readdirSync(at, { withFileTypes: true });
    } catch {
      problems.push(`game/${rel} cannot be read`);
      return;
    }
    for (const entry of listing) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (Buffer.byteLength(`game/${childRel}`, 'utf8') > caps.game_path_max_bytes) {
        problems.push(`path too long: game/${childRel}`);
      }
      if (entry.isDirectory()) {
        entries += 1;
        walk(join(at, entry.name), childRel);
      } else if (entry.isFile()) {
        entries += 1;
        bytes += statSync(join(at, entry.name)).size;
      } else {
        problems.push(`not a plain file: game/${childRel}`);
      }
    }
  };
  walk(join(dir, 'game'), '');
  if (entries > caps.game_max_files) problems.push(`game/ holds ${entries} entries, cap is ${caps.game_max_files}`);
  if (bytes > caps.game_max_bytes) problems.push(`game/ is ${bytes} bytes, cap is ${caps.game_max_bytes}`);
  const indexPath = join(dir, 'game', 'index.html');
  if (!existsSync(indexPath)) problems.push('game/index.html is missing');
  else if (statSync(indexPath).size > 1024 * 1024) problems.push('game/index.html is over 1 MiB');
  const shotsDir = join(dir, 'screenshots');
  const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')) : [];
  if (shots.length < 3 || shots.length > caps.screenshots.max) {
    problems.push(`screenshots/ holds ${shots.length} images, need 3 to ${caps.screenshots.max}`);
  }
  for (const name of shots) {
    const size = statSync(join(shotsDir, name)).size;
    if (size > caps.screenshots.max_bytes) problems.push(`screenshots/${name} is ${size} bytes, cap is ${caps.screenshots.max_bytes}`);
  }
  if (problems.length === 0) problems.push('no cap breach found; see the refusal above');
  return problems;
}
