import { defineConfig } from 'vitest/config';

// Unit tests for platform-independent logic only. React Native component tests come later.
export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts'],
      reporter: ['text-summary', 'json-summary'],
    },
  },
});
