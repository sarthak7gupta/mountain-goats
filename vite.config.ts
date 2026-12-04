import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base path for GitHub Pages - change to '/' if deploying to root (username.github.io)
// or '/repository-name/' if deploying to project page (username.github.io/repository-name)
const base = process.env.VITE_BASE_PATH || '/mountain-goats/';

export default defineConfig({
  base,
  plugins: [
    react(),
    {
      name: 'static-play-routes',
      apply: 'build',
      async writeBundle({ dir }) {
        if (!dir) return;
        // Static hosts such as GitHub Pages serve directory indexes without an SPA fallback.
        for (const route of ['pass-and-play', 'game']) {
          await mkdir(join(dir, route), { recursive: true });
          await copyFile(join(dir, 'index.html'), join(dir, route, 'index.html'));
        }
      },
    },
  ],
  server: {
    port: 3000,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
    // Password hashing and full UI flows can exceed 5s when every suite runs in parallel.
    testTimeout: 20000,
  },
});
