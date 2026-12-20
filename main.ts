import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const output = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const shots = join(output, 'screenshots');
mkdirSync(shots, { recursive: true });
for (const name of ['game', 'screenshots']) {
  const source = join(import.meta.dirname, name);
  if (existsSync(source)) cpSync(source, join(output, name), { recursive: true });
}
if (!readdirSync(shots).length) {
  const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  writeFileSync(join(shots, 'preview.png'), Buffer.from(pixel, 'base64'));
}
const dossier = buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648
});
writeFileSync(join(output, 'dossier.json'), dossier);
