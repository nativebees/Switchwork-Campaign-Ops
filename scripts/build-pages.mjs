import { copyFile, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

// Pages receives only the media used by the public workspace. The local handoff
// can contain an unpublished seller preview and source ZIP in the same checkout.
const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = join(root, 'dist-pages');
const sceneLayers = ['platform', 'edge-plate', 'engine-mask', 'palm-sky', 'palm-station', 'palm-canopy', 'palm-signal'];
const notices = (await readdir(join(root, 'public/notices'))).filter((name) => name.endsWith('.txt'));
const publicAssets = [
  'favicon.svg',
  'campaign/mark.svg',
  'campaign/junction.webp',
  'campaign/review-desk-key-art.jpg',
  ...sceneLayers.map((name) => 'campaign/' + name + '.webp'),
  // Font and library licences ship with the site.
  ...notices.map((name) => 'notices/' + name),
];
const publicDir = await mkdtemp(join(tmpdir(), 'switchyard-pages-'));

try {
  for (const asset of publicAssets) {
    const target = join(publicDir, asset);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(join(root, 'public', asset), target);
  }
  await build({ root, mode: 'pages', publicDir, build: { outDir, emptyOutDir: true } });
  // Use the campaign entry metadata at both URLs. Explicit seller hash routes
  // continue to render their original components in the same bundle.
  await copyFile(join(outDir, 'switchyard.html'), join(outDir, 'index.html'));
} finally {
  await rm(publicDir, { recursive: true, force: true });
}
