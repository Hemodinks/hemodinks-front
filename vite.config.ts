import { randomUUID } from 'node:crypto';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

const appBuildId = randomUUID();

export default defineConfig(({ mode }) => ({
  define: { __APP_BUILD_ID__: JSON.stringify(appBuildId) },
  plugins: [
    {
      name: 'app-build-version',
      transformIndexHtml: () => [{
        tag: 'meta',
        attrs: { name: 'hemodinks-build-id', content: appBuildId },
        injectTo: 'head',
      }],
    },
    react(),
    mode === 'analyze'
      ? visualizer({
          filename: 'dist/bundle-stats.html',
          gzipSize: true,
          brotliSize: true,
          template: 'treemap',
        })
      : null,
  ].filter(Boolean),
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll('\\', '/');

          // #412: só o driver.js; o TutorialProvider é estático e carrega o driver.js sob demanda.
          if (normalizedId.includes('/node_modules/driver.js/')) {
            return 'tutorial-runtime';
          }

          if (!normalizedId.includes('/node_modules/')) {
            return undefined;
          }

          if (normalizedId.includes('react-router-dom') || normalizedId.includes('react-dom') || normalizedId.includes('/react/')) {
            return 'react-vendor';
          }

          if (normalizedId.includes('@tanstack/react-query')) {
            return 'query-vendor';
          }

          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    globals: true,
    // App.*.test exercises complete authenticated form flows. Five seconds is
    // too close to the observed runtime under parallel CI load and made
    // unrelated cases fail nondeterministically without assertion failures.
    testTimeout: 10_000,
    // #457: competing with ~200 jsdom files, each App.* flow (login → painel → tela)
    // passed 10 s locally. They run as a second group, after the rest finishes,
    // so they get the machine to themselves. Measured alone, the slowest flows take
    // 4–7 s and 1.5–2× that with coverage (CI), so this group allows 20 s per test.
    // `include` lives only in the projects: with `extends: true` it would be concatenated.
    projects: [
      { extends: true, test: { name: 'unit', include: ['src/**/*.{test,spec}.{ts,tsx}'], exclude: ['src/App.*.test.tsx'], sequence: { groupOrder: 0 } } },
      { extends: true, test: { name: 'app-flows', include: ['src/App.*.test.tsx'], testTimeout: 20_000, sequence: { groupOrder: 1 } } },
    ],
    // Only `npm run test:coverage` (CI) enables this; `npm test` stays fast (#265).
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.{test,spec}.{ts,tsx}', 'src/test/**', 'src/setupTests.ts', 'src/**/*.d.ts'],
      reporter: ['text-summary', 'json-summary'],
      reportsDirectory: 'coverage',
      reportOnFailure: true,
      // Floor only for auth/session areas, a few points under the 2026-11-21 baseline
      // (services 87/87/74/85, auth 85/84/81/76 — lines/statements/functions/branches).
      thresholds: {
        'src/services/**': { lines: 85, statements: 85, functions: 70, branches: 80 },
        'src/features/auth/**': { lines: 80, statements: 80, functions: 75, branches: 70 },
      },
    },
  },
}));
