import { defineConfig } from 'vitest/config';
// @ts-expect-error plain JS
import { rapierWasm, squeezed } from './tools/build-plugins.mjs';

// Relative base so the build works at any path (GitHub Pages sub-path, devbox IP).
export default defineConfig({
  base: './',
  plugins: [rapierWasm(), squeezed()],
  server: { host: '0.0.0.0', port: 5180, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 5181, allowedHosts: true },
  build: {
    target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 4000,
    // Libraries and texts change seldom and are fetched side by side with the game.
    rolldownOptions: { output: { codeSplitting: { groups: [
      { name: 'three', test: /node_modules[\\/](three|postprocessing|n8ao)[\\/]/ },
      { name: 'rapier', test: /node_modules[\\/]@dimforge[\\/]/ },
      { name: 'texts', test: /src[\\/](content|prose|talk)[\\/]data[\\/]/ },
    ] } } },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
