import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC is required so NestJS decorators emit the metadata used by dependency injection.
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.e2e.spec.ts'],
    environment: 'node',
    globalSetup: ['test/global-setup.ts'],
    // E2E suites share one database; run files sequentially to keep them independent.
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/generated/**',
        'src/**/*.spec.ts',
        'src/main.ts',
        'src/worker.ts',
        'src/cli.ts',
      ],
      reporter: ['text-summary', 'json-summary'],
    },
  },
});
