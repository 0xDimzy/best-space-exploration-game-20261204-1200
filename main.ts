// Ember Reach — the hand-in program (Node 22, standard library only). It copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The grader runs this program twice and both runs must write the same bytes,
// so a local run builds the dossier twice (into two scratch directories) and
// refuses to hand in a dossier whose bytes differ between the runs.

import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files in all).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function buildInto(dir: string): void {
  mkdirSync(dir, { recursive: true });
  cpSync(join(here, 'game'), join(dir, 'game'), { recursive: true });
  mkdirSync(join(dir, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(dir, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(dir, 'dossier.json'), buildDossier(dir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
    throw err;
  }
}

try {
  buildInto(out);
} catch (err) {
  if (!(err instanceof DossierError)) {
    console.error(`main.ts: build failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exit(1);
}

// Remove a scratch tree whose copies kept the repo's read-only modes (444/555):
// plain rmSync cannot unlink inside read-only dirs, so make the tree writable
// first. Best effort — a leftover scratch dir in tmp is harmless.
function removeTree(dir: string): void {
  try {
    const stack: string[] = [dir];
    while (stack.length > 0) {
      const p = stack.pop();
      if (p === undefined) break;
      const st = statSync(p);
      if (st.isDirectory()) {
        chmodSync(p, 0o755);
        for (const entry of readdirSync(p)) stack.push(join(p, entry));
      } else {
        chmodSync(p, 0o644);
      }
    }
  } catch {
    // Fall through: rmSync below may still succeed.
  }
  rmSync(dir, { recursive: true, force: true });
}

// Second run, into scratch space: the dossier must be byte-identical, the way
// the grader's two runs must agree. The scratch dir lives in os.tmpdir(): the
// grader runs with a read-only root, so a scratch dir beside /output (/.ember-...)
// fails with EACCES, and a scratch dir inside /output is not an option either —
// output names must start with a letter, digit or underscore.
let failed = false;
let scratch: string | undefined;
try {
  scratch = mkdtempSync(join(tmpdir(), 'ember-reach-'));
  buildInto(scratch);
  const first = readFileSync(join(out, 'dossier.json'));
  const second = readFileSync(join(scratch, 'dossier.json'));
  if (!first.equals(second)) {
    console.error('main.ts: dossier.json differs between the two runs — the hand-in is not deterministic.');
    failed = true;
  }
} catch (err) {
  if (!(err instanceof DossierError)) {
    console.error(`main.ts: determinism check failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  failed = true;
} finally {
  if (scratch !== undefined) removeTree(scratch);
}
if (failed) process.exit(1);
