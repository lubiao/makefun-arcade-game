// VOIDBLOOM hand-in program.
//
// Copies this repository's game/ and screenshots/ into the output directory
// and writes dossier.json there with buildDossier from the kit library.
// The grader provides /output; outside the grader MAKEFUN_OUTPUT_DIR names
// the output directory instead. Node standard library only, no build step:
// Node 22 runs this TypeScript file as it is.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** Absolute path of this repository's root (the directory holding main.ts). */
const repoRoot: string = dirname(fileURLToPath(import.meta.url));

/**
 * Where the hand-in goes: MAKEFUN_OUTPUT_DIR when set, else the grader's
 * /output when it can be created, else a local output/ beside main.ts.
 */
function outputDirectory(): string {
  const fromEnv: string | undefined = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv !== undefined && fromEnv !== '') return resolve(fromEnv);
  try {
    mkdirSync('/output', { recursive: true });
    return '/output';
  } catch {
    return join(repoRoot, 'output');
  }
}

/** Copies one repository directory (game/ or screenshots/) into the output. */
function copyInto(sourceName: string, outDir: string): void {
  cpSync(join(repoRoot, sourceName), join(outDir, sourceName), {
    recursive: true,
    dereference: false,
    force: true,
  });
}

function main(): void {
  const outDir: string = outputDirectory();
  mkdirSync(outDir, { recursive: true });
  copyInto('game', outDir);
  copyInto('screenshots', outDir);
  const dossier: Uint8Array = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

main();
