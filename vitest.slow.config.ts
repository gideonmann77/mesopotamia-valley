import { defineConfig } from "vitest/config";

// Slow suite (`npm run test:slow`): the statistical heaven test and full-game simulations (§22).
export default defineConfig({
  test: {
    include: ["tests/back-to-ur/**/*.slow.test.ts"],
    passWithNoTests: true,
    testTimeout: 20 * 60 * 1000,
  },
});
