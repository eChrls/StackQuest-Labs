import { defineConfig } from 'vitest/config';

// One database for all the files: they run one after another.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], fileParallelism: false } });
