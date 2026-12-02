import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Connect, Plugin } from 'vite';

const file = fileURLToPath(new URL('../private-reference/fieldwork-preview.html', import.meta.url));

/** Local dev/preview access to Sean's unpublished reference, outside Vite's public directory. */
export function privateSellerReference(): Plugin {
  let enabled = false;
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    const path = (req.url ?? '').split('?')[0];
    if (!enabled || !path.endsWith('/fieldwork-preview.html') || !['GET', 'HEAD'].includes(req.method ?? '')) return next();
    const bytes = readFileSync(file);
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': String(bytes.length),
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  };
  return {
    name: 'switchyard-local-reference',
    config(_config, env) {
      enabled = env.mode !== 'pages' && existsSync(file);
      return { define: { __SWITCHYARD_HAS_PRIVATE_REFERENCE__: JSON.stringify(enabled) } };
    },
    configureServer(server) {
      server.middlewares.use(serve);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serve);
    },
  };
}
