import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

// A host reads one HTML resource. Bundle the official browser SDK into it so the
// card works offline, including when the host blocks external scripts.
await mkdir('dist', { recursive: true });
const ui = await build({
  entryPoints: ['view.ts'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  minify: true,
  write: false,
  legalComments: 'inline',
});
const template = await readFile('view.html', 'utf8');
await writeFile(
  'dist/readiness.html',
  template.replace('<!-- APP_SCRIPT -->', () => `<script>${ui.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`),
);
await build({
  entryPoints: ['server.ts', 'harness.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  outdir: 'dist',
  outExtension: { '.js': '.mjs' },
});
