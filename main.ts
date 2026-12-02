// Meteor Mail — Courier of the Night Sky.
// You are Pip, a courier ship flying the night sky: shoot the meteors raining
// down, catch the drifting star parcels, and never let a rock touch the hull.
// A near miss pays — grazing a meteor builds the combo multiplier — and big
// rocks split into two small ones when shot. Every wave is faster and denser
// than the last.
//
// Controls: arrow keys or WASD to fly (or hold the mouse to steer), Space or
// click to shoot, R to restart after game over. The score sits at the top of
// the screen, lives in the top-left corner, the wave number top-right, and
// game over shows the final score.
//
// This file is the entrypoint (Node 22, standard library only). It hands the
// game in: it copies this directory's game/ folder — plain static files a
// desktop browser loads offline, game/index.html plus its ES modules, no
// library and no network request — and the screenshots/ beside this file into
// /output, then writes /output/dossier.json, the summary the judge reads,
// using the vendored make.fun library.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

// Where this file lives, and where the hand-in goes.
const sourceRoot = fileURLToPath(new URL('.', import.meta.url));
const destinationRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function makeDirectory(path: string): void {
  mkdirSync(path, { recursive: true });
}

makeDirectory(destinationRoot);
cpSync(join(sourceRoot, 'game'), join(destinationRoot, 'game'), { recursive: true });
makeDirectory(join(destinationRoot, 'screenshots'));
if (existsSync(join(sourceRoot, 'screenshots'))) {
  cpSync(join(sourceRoot, 'screenshots'), join(destinationRoot, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces (reference/gate.json): text_max_bytes is the
// only one that shapes the dossier's bytes. The rest mirror refusals the
// scorer would make — too many screenshots, one over 256 KiB, more than 993
// files or 48 MiB under game/, or a path under game/ longer than 1000 bytes —
// so a local run fails the same way the grader would.
const submissionCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(destinationRoot, 'dossier.json'), buildDossier(destinationRoot, submissionCaps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  // buildDossier stops at the first thing it refuses; list them all here,
  // each with the path and the cap it breaks, and exit 1. The grader keeps a
  // run's output from you, so this local run is where you read it.
  console.error(describeRefusals(destinationRoot, submissionCaps, error));
  process.exitCode = 1;
}

// ---- why a dossier was refused: the same checks buildDossier runs, in full ----

/** Formats a number with thousands separators so diagnostics stay readable. */
function prettyCount(value: number): string {
  return value.toLocaleString('en-US');
}

/** True when `path` exists and is a folder; false for anything else. */
function isFolder(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * The entries of `path` (with file types), or an empty list — recording why —
 * when the folder cannot be listed.
 */
function readEntries(path: string, label: string, problems: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${label} cannot be read`);
    return [];
  }
}

/**
 * Every reason buildDossier would refuse the hand-in at `outputDir` under
 * `caps`, one line each: a cap breach (`dossier cap:`) naming the path, the
 * measured size or count, and the limit — or a broken rule (`dossier:`).
 * buildDossier itself stops at the first refusal; this walks the whole tree
 * so a single run shows everything at once. It only reads directory listings
 * and the first 8 bytes of each screenshot.
 */
function collectRefusals(outputDir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const gameDir = join(outputDir, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxTreeBytes = caps.game_max_bytes ?? Infinity;
  const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isFolder(gameDir)) {
    problems.push('dossier: game/ is missing or not a folder (it holds the game\'s static files, with index.html at its root)');
  } else {
    const foundFiles: { path: string; bytes: number }[] = [];
    const foundDirs: string[] = [];
    const overlong: string[] = [];
    // Entries below the tree's root, counted per top-level folder: where an
    // over-the-cap count comes from.
    const perTop = new Map<string, number>();
    let entryCount = 0;

    const walk = (relative: string): void => {
      const absolute = relative === '' ? gameDir : join(gameDir, relative);
      const shown = relative === '' ? 'game/' : `game/${relative}/`;
      for (const entry of readEntries(absolute, shown, problems)) {
        const child = relative === '' ? entry.name : `${relative}/${entry.name}`;
        const childBytes = Buffer.byteLength(child);
        if (childBytes > maxPathBytes) {
          overlong.push(`dossier cap: game/${child} is a path of ${prettyCount(childBytes)} bytes (max ${prettyCount(maxPathBytes)})`);
        }
        entryCount++;
        const top = child.split('/')[0]!;
        const stats = lstatSync(join(gameDir, child));
        if (stats.isDirectory()) {
          foundDirs.push(child);
          walk(child);
        } else if (stats.isFile()) {
          foundFiles.push({ path: child, bytes: stats.size });
        } else {
          problems.push(`dossier: game/${child} is a symbolic link or special file (game/ holds plain files and folders only)`);
        }
        if (relative !== '') perTop.set(top, (perTop.get(top) ?? 0) + 1);
      }
    };
    walk('');

    problems.push(...overlong.slice(0, 5));
    if (overlong.length > 5) {
      problems.push(`dossier cap: ... and ${prettyCount(overlong.length - 5)} more paths under game/ over ${prettyCount(maxPathBytes)} bytes`);
    }
    if (entryCount > maxEntries) {
      const busiest = [...perTop].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `game/${top}/ (${prettyCount(count)})`);
      problems.push(`dossier cap: game/ has ${prettyCount(entryCount)} files and folders (max ${prettyCount(maxEntries)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`);
    }
    const totalBytes = foundFiles.reduce((sum, f) => sum + f.bytes, 0);
    if (totalBytes > maxTreeBytes) {
      const largest = [...foundFiles].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `game/${f.path} (${prettyCount(f.bytes)} bytes)`);
      problems.push(`dossier cap: game/'s files come to ${prettyCount(totalBytes)} bytes (max ${prettyCount(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const indexPage = foundFiles.find((f) => f.path === 'index.html');
    if (foundDirs.includes('index.html')) {
      problems.push('dossier: game/index.html is a folder, not the page');
    } else if (indexPage === undefined) {
      problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    } else if (indexPage.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: game/index.html is ${prettyCount(indexPage.bytes)} bytes (max ${prettyCount(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // screenshots/: its plain files whose names do not start with '.', in name
  // order, as buildDossier reads them.
  const shotsDir = join(outputDir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isFolder(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a folder (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readEntries(shotsDir, 'screenshots/', problems)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${prettyCount(shots.length)} files (max ${prettyCount(maxShots)}): ${shots.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const shotPath = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const shotBytes = lstatSync(shotPath).size;
      if (shotBytes > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${prettyCount(shotBytes)} bytes (max ${prettyCount(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(shotPath, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const looksPng = head.equals(pngMagic);
      const looksJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!looksPng && !looksJpeg) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return problems;
}

/**
 * What this file prints on stderr when buildDossier refuses: every refusal
 * found above, then buildDossier's own words for the first one it met.
 */
function describeRefusals(outputDir: string, caps: DossierCaps, error: Error): string {
  let problems: string[] = [];
  try {
    problems = collectRefusals(outputDir, caps);
  } catch {
    // A file vanished mid-walk: buildDossier's own words below still name the refusal.
  }
  if (problems.length === 0) return `main.ts: dossier.json was not written: ${error.message}`;
  return [
    `main.ts: dossier.json was not written — buildDossier refused this entry for ${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}:`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first refusal it met: ${error.message})`,
  ].join('\n');
}
