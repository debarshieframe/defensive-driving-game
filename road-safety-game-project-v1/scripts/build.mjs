// Bundles src/ into dist/. The result opens by double-clicking dist/index.html.
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const options = {
  absWorkingDir: root, entryPoints: { game: 'src/main.js' }, bundle: true, format: 'iife',
  target: 'es2022', outdir: 'dist', loader: { '.json': 'json' }, legalComments: 'inline', logLevel: 'info',
};
export function copyStatic() {
  rmSync(path.join(root, 'dist'), { recursive: true, force: true });
  mkdirSync(path.join(root, 'dist'), { recursive: true });
  cpSync(path.join(root, 'public'), path.join(root, 'dist'), { recursive: true });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { copyStatic(); await build({ ...options, minify: false }); }
