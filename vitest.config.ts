import { defineConfig } from "vitest/config";

// Fast suite (`npm test`): every *.test.ts under tests/back-to-ur except *.slow.test.ts.
export default defineConfig({
  test: {
    include: ["tests/back-to-ur/**/*.test.ts"],
    exclude: ["tests/back-to-ur/**/*.slow.test.ts", "node_modules/**"],
    testTimeout: 30000,
  },
});
