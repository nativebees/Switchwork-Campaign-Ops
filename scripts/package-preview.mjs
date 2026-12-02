/**
 * After npm run build, produce an offline HTML file and an editable source archive.
 * Both files are available under /handoff on the local dev and preview servers.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, statSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';
import { build } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const output = resolve(process.argv[2] ?? join(root, '../switchyard-handoff'));
const htmlName = 'Switchyard-preview.html';
const zipName = 'Switchyard-source.zip';
const referencePath = join(root, 'private-reference/fieldwork-preview.html');
const contentTypes = {
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

function dataUrl(path) {
  const mime = contentTypes[extname(path)];
  if (!mime) throw new Error('Unknown asset type: ' + path);
  return 'data:' + mime + ';base64,' + readFileSync(path).toString('base64');
}

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (['node_modules', 'dist', 'handoff', '.git', 'test-results', 'playwright-report', '.vite'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (entry.isFile() && !/^(?:\.env(?:\.|$)|\.DS_Store$)|(?:\.local|\.tsbuildinfo|\.pem|\.key)$/.test(entry.name)) yield path;
  }
}

function inlineStyles(html) {
  return html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) => {
    const stylesheet = resolve(dist, href);
    const css = readFileSync(stylesheet, 'utf8').replace(
      /url\(\s*(?:["']?)(\.{0,2}\/[^()"'\s]+|[\w.-]+\.(?:woff2|webp|jpe?g|svg|png))(?:["']?)\s*\)/gi,
      (original, assetPath) => {
        if (assetPath.startsWith('//')) throw new Error('Expected a local asset: ' + original);
        const path = assetPath.startsWith('/') ? join(dist, assetPath) : resolve(dirname(stylesheet), assetPath);
        return 'url("' + dataUrl(path) + '")';
      },
    );
    return '<style>' + css + '</style>';
  });
}

function offlineBootstrap(sourceOnly, fragments, elementIds) {
  const entries = [...files(join(dist, 'campaign'))].filter((path) => contentTypes[extname(path)]);
  const assets = Object.fromEntries(entries.map((path) => [relative(dist, path).split('\\').join('/'), dataUrl(path)]));
  const seller = existsSync(referencePath) ? readFileSync(referencePath).toString('base64') : '';
  // Each embedded file becomes a Blob URL only when an operator opens its control.
  return [
    '(() => {',
    'const assets = window.__switchyardAssets = ' + JSON.stringify(assets) + ';',
    'function addFile(path, encoded, type) {',
    '  let url;',
    '  Object.defineProperty(assets, path, {get(){',
    '    if (!url) url = URL.createObjectURL(new Blob([Uint8Array.from(atob(encoded), c => c.charCodeAt(0))], {type}));',
    '    return url;',
    '  }});',
    '}',
    seller ? 'addFile("fieldwork-preview.html", ' + JSON.stringify(seller) + ', "text/html;charset=utf-8");' : '',
    'addFile("handoff/' + zipName + '", ' + JSON.stringify(sourceOnly.toString('base64')) + ', "application/zip");',
    'const fragments = ' + JSON.stringify(fragments) + ';',
    'const ids = ' + JSON.stringify(elementIds) + ';',
    'let selfURL;',
    'Object.defineProperty(assets, "handoff/' + htmlName + '", {get(){',
    '  if (!selfURL) {',
    '    const parts = fragments.flatMap((text, i) => i < ids.length ? [text, document.getElementById(ids[i]).textContent] : [text]);',
    '    selfURL = URL.createObjectURL(new Blob(parts, {type:"text/html;charset=utf-8"}));',
    '  }',
    '  return selfURL;',
    '}});',
    'if (!location.hash) location.replace("#/campaign/control");',
    '})();',
  ].join('\n');
}

async function portableHtml(sourceOnly) {
  let html = readFileSync(join(dist, 'switchyard.html'), 'utf8');
  const script = /<script\b[^>]*src="([^"]+)"[^>]*><\/script>/;
  const entry = html.match(script)?.[1];
  if (!entry) throw new Error('Expected an application entry in dist/switchyard.html. Run npm run build first.');
  // Resolve any generated JS chunks into one script, including modules shared with the original entry.
  const output = await build({
    configFile: false,
    root,
    publicDir: false,
    logLevel: 'error',
    build: { write: false, minify: true, lib: { entry: resolve(dist, entry), name: 'SwitchyardPortable', formats: ['iife'] } },
  });
  const result = Array.isArray(output) ? output[0] : output;
  const scripts = result.output.filter((item) => item.type === 'chunk');
  if (scripts.length !== 1) throw new Error('Expected one portable application bundle.');
  html = html.replace(script, '').replace(/<link\b[^>]*rel="modulepreload"[^>]*>/g, '');
  html = html.replace(/(<link\b[^>]*rel="icon"[^>]*href=")([^"]+)(")/, (_, start, href, end) => start + dataUrl(resolve(dist, href)) + end);
  html = inlineStyles(html);
  // A browser can reconstruct the clean, original document from its literal style/script
  // blocks. This also works in a renamed local file and omits the visitor’s edits.
  const marker = '<!--SWITCHYARD-BLOCK-->';
  const ids = [];
  const contents = [];
  html = html.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => {
    const id = 'sy-css-' + ids.length;
    ids.push(id);
    contents.push(css);
    return '<style id="' + id + '">' + marker + '</style>';
  });
  ids.push('sy-bootstrap', 'sy-main-js');
  html = html.replace(
    '</body>',
    () => '<script id="sy-bootstrap">' + marker + '</script><script id="sy-main-js">' + marker + '</script></body>',
  );
  const fragments = html.split(marker);
  const escapeEndTag = (code) => code.replace(/<\/script/gi, '<\\/script');
  contents.push(escapeEndTag(offlineBootstrap(sourceOnly, fragments, ids)), escapeEndTag(scripts[0].code));
  return fragments.map((text, i) => text + (contents[i] ?? '')).join('');
}

// Store a standard UTF-8 ZIP with deflated entries, without relying on a system zip executable.
function sourceArchive(html) {
  const rootFiles = [...readdirSync(root)].filter((name) =>
    /^(?:[\w.-]+\.md|index\.html|switchyard\.html|package(?:-lock)?\.json|tsconfig\.json|vite\.config\.ts|playwright(?:\.[\w-]+)*\.ts|\.gitignore|\.prettierignore|\.prettierrc\.json)$/.test(
      name,
    ),
  );
  const trees = ['src', 'public', 'tests', 'scripts', 'connector', 'docs', '.github'];
  const paths = [...rootFiles.map((name) => join(root, name)), ...trees.flatMap((name) => [...files(join(root, name))])];
  const data = [];
  const directory = [];
  let offset = 0;
  let centralLength = 0;
  function add(name, bytes) {
    const filename = Buffer.from('switchyard/' + name.split('\\').join('/'));
    const compressed = deflateRawSync(bytes);
    const checksum = crc32(bytes);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x800, 6);
    local.writeUInt16LE(8, 8);
    // DOS timestamp of January 1, 1980 keeps repeat builds independent of the host clock.
    local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(bytes.length, 22);
    local.writeUInt16LE(filename.length, 26);
    data.push(local, filename, compressed);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4, 30);
    central.writeUInt32LE(offset, 42);
    directory.push(central, filename);
    centralLength += central.length + filename.length;
    offset += local.length + filename.length + compressed.length;
  }
  for (const path of paths) add(relative(root, path), readFileSync(path));
  // Only the operator's local handoff carries this reference. Git and Pages exclude it.
  if (existsSync(referencePath)) add('private-reference/fieldwork-preview.html', readFileSync(referencePath));
  if (html) add(htmlName, Buffer.from(html));
  const count = directory.length / 2;
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(centralLength, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...data, ...directory, end]);
}

mkdirSync(output, { recursive: true });
const html = await portableHtml(sourceArchive());
writeFileSync(join(output, htmlName), html);
writeFileSync(join(output, zipName), sourceArchive(html));
for (const dir of [join(root, 'public/handoff'), join(dist, 'handoff')]) {
  mkdirSync(dir, { recursive: true });
  for (const name of [htmlName, zipName]) {
    if (resolve(dir) !== output) copyFileSync(join(output, name), join(dir, name));
  }
}
for (const name of [htmlName, zipName]) console.log(`${join(output, name)} (${statSync(join(output, name)).size} bytes)`);
