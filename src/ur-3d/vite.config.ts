import { defineConfig } from 'vitest/config';

// Relative base so the build works at any path (GitHub Pages sub-path, devbox IP).
export default defineConfig({
  base: './',
  server: { host: '0.0.0.0', port: 5180, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 5181, allowedHosts: true },
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 4000 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
