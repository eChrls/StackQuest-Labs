import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Every file uses the same database, so files run one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
