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

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  for (const dir of [gameDir, shotsDir]) {
    if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
      throw new Error(`missing required directory: ${dir}`);
    }
  }
  rmSync(OUTPUT_DIR, { recursive: true, force: true });
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyTree(gameDir, join(OUTPUT_DIR, 'game'));
  copyTree(shotsDir, join(OUTPUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
}

main();
