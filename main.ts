// Tumbleforge — the hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes the dossier buildDossier derives from them, so the
// sealed scorer can check the entry byte for byte. Standard library only;
// it runs twice and must write the same bytes both times.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output.

import {
  chmodSync,
  copyFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(source: string, target: string): void {
  const stat = lstatSync(source);
  if (stat.isSymbolicLink()) {
    throw new Error(`refusing to copy symbolic link: ${source}`);
  }
  if (stat.isDirectory()) {
    mkdirSync(target, { recursive: true });
    const entries = readdirSync(source).sort();
    for (const entry of entries) {
      copyTree(join(source, entry), join(target, entry));
    }
    return;
  }
  if (stat.isFile()) {
    copyFileSync(source, target);
    return;
  }
  throw new Error(`unsupported entry (not a file or directory): ${source}`);
}

// Make a previous run's output removable: copies made with copyFileSync
// keep the source's 0444 mode, and a read-only directory cannot have its
// entries removed, so chmod everything writable first. Symlinks are left
// alone and removed as links, never followed.
function makeRemovable(path: string): void {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink()) {
    return;
  }
  if (stat.isDirectory()) {
    for (const entry of readdirSync(path).sort()) {
      makeRemovable(join(path, entry));
    }
    chmodSync(path, 0o700);
    return;
  }
  chmodSync(path, 0o600);
}

// Clear only what is inside dir, never dir itself: in the grader /output
// is a mount point owned by root, so removing it fails outright (EBUSY
// because it is a mount point, EACCES because its parent / is not writable
// by the grader user). Creating it when missing is fine.
function clearOutputDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir).sort()) {
    const path = join(dir, entry);
    makeRemovable(path);
    rmSync(path, { recursive: true, force: true });
  }
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  for (const dir of [gameDir, shotsDir]) {
    if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
      throw new Error(`missing required directory: ${dir}`);
    }
  }
  clearOutputDir(OUTPUT_DIR);
  copyTree(gameDir, join(OUTPUT_DIR, 'game'));
  copyTree(shotsDir, join(OUTPUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
}

main();
