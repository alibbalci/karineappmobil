import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    passWithNoTests: false,
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'] } },
      {
        test: {
          name: 'rules',
          include: ['test/rules/**/*.test.ts'],
          fileParallelism: false,
          testTimeout: 20_000,
          hookTimeout: 30_000,
        },
      },
      {
        test: {
          name: 'integration',
          include: ['test/integration/**/*.test.ts'],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      // Every hand-written module counts, including untested ones. SDK
      // composition and adapters are proven by the emulator suites instead.
      include: ['src/**/*.ts'],
      exclude: [
        'src/index.ts',
        'src/core/auth/admin-identity-verifier.ts',
        'src/features/auth/data/**',
        'src/features/auth/presentation/auth-callables.ts',
      ],
      reporter: ['text', 'lcovonly'],
      thresholds: { lines: 80 },
    },
  },
});
