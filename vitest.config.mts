import { defineConfig } from 'vitest/config';

// its own file rather than a `test` key in vite.config.mjs, because that config is now built
// around react-router's plugin — which transforms route modules and has no business running
// here. both test files are pure: the store's actions and the chart arithmetic, no dom and no
// server, so all this needs is the path aliases
export default defineConfig({
  resolve: {
    // the `paths` table in tsconfig.json, same as everywhere else
    tsconfigPaths: true,
  },

  test: {
    environment: 'node',
    include: ['**/*.test.ts', '**/*.test.tsx'],
    setupFiles: ['./vitest.setup.ts'],
  },
});
