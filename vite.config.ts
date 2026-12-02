import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { privateSellerReference } from './scripts/private-reference';

// Relative base so the static build works from any path on any static host.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), privateSellerReference()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  // One small app, one chunk. React, the drag library, the scenario copy and the station plate's inline overlay make up most of it.
  build: { chunkSizeWarningLimit: 950, rolldownOptions: { input: { index: 'index.html', switchyard: 'switchyard.html' } } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
