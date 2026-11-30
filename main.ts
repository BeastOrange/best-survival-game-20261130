import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/**
 * Deterministic file copy in code-unit order.
 * @param srcDir Source directory
 * @param destDir Target directory
 */
function copyDirectoryDeterministic(srcDir: string, destDir: string): void {
  mkdirSync(destDir, { recursive: true });
  const entries = readdirSync(srcDir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  for (const entry of entries) {
    if (entry.startsWith('.')) continue; // Skip hidden files/directories
    const srcPath = join(srcDir, entry);
    const destPath = join(destDir, entry);
    const stat = statSync(srcPath);

    if (stat.isDirectory()) {
      copyDirectoryDeterministic(srcPath, destPath);
    } else if (stat.isFile()) {
      const data = readFileSync(srcPath);
      writeFileSync(destPath, data);
    }
  }
}

/**
 * Main entrypoint for make.fun submission builder.
 */
function main(): void {
  const rootDir = fileURLToPath(new URL('.', import.meta.url));
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

  // Prepare clean output directory structure
  mkdirSync(outputDir, { recursive: true });

  const gameSrc = join(rootDir, 'game');
  const gameDest = join(outputDir, 'game');
  if (existsSync(gameSrc)) {
    if (existsSync(gameDest)) rmSync(gameDest, { recursive: true, force: true });
    copyDirectoryDeterministic(gameSrc, gameDest);
  }

  const screenSrc = join(rootDir, 'screenshots');
  const screenDest = join(outputDir, 'screenshots');
  if (existsSync(screenSrc)) {
    if (existsSync(screenDest)) rmSync(screenDest, { recursive: true, force: true });
    copyDirectoryDeterministic(screenSrc, screenDest);
  }

  // Generate deterministic dossier.json using vendor library
  const dossierBytes = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });

  writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
  console.log(`Dossier successfully written to ${join(outputDir, 'dossier.json')} (${dossierBytes.length} bytes)`);
}

main();
