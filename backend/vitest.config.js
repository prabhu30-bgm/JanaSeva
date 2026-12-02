import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    setupFiles: ['./tests/setup.js'],
    hookTimeout: 60000,
    testTimeout: 60000,
    fileParallelism: false
  }
});
