import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// NOTE: no `define` of API keys on purpose. Anything defined here is inlined
// into the public JS bundle (GitHub Pages / Yandex), i.e. leaked. If a Gemini
// feature is ever needed, call it through a server-side proxy instead.
// Stamps the service worker with a per-build id so each deploy gets a fresh cache.
function stampServiceWorker() {
  const buildId = Date.now().toString(36);
  return {
    name: 'stamp-service-worker',
    apply: 'build' as const,
    closeBundle() {
      const file = path.resolve('dist/sw.js');
      if (!fs.existsSync(file)) return;
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/__BUILD_ID__/g, buildId));
    },
  };
}

export default defineConfig(() => {
  return {
    // Relative base: the build works both at the repo root (dev/preview) and
    // on GitHub Pages project sites (https://<user>.github.io/<repo>/).
    base: './',
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react(), stampServiceWorker()],
    resolve: {
      alias: {
        '@': path.resolve('./src'),
      },
    },
  };
});
