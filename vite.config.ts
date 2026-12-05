import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// NOTE: no `define` of API keys on purpose. Anything defined here is inlined
// into the public JS bundle (GitHub Pages / Yandex), i.e. leaked. If a Gemini
// feature is ever needed, call it through a server-side proxy instead.
export default defineConfig(() => {
  return {
    // Relative base: the build works both at the repo root (dev/preview) and
    // on GitHub Pages project sites (https://<user>.github.io/<repo>/).
    base: './',
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve('./src'),
      },
    },
  };
});
