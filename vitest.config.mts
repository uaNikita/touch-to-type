import { defineConfig } from 'vitest/config';

// its own file rather than a `test` key in vite.config.mjs, because that config is now built
// around react-router's plugin — which transforms route modules and has no business running
// here. all either project needs from it is the path aliases.
//
// **two projects, and the split is what decides `import.meta.env.SSR`.** vitest derives the
// transform mode from the environment: node means ssr, and the store's two isomorphic guards
// (`processAction`, `fetchJSON`) then short-circuit — so under a single node project no test
// could ever reach the half of the store that writes to a cookie or to localStorage, and one
// that asserted on it would pass without executing it. anything isomorphic therefore belongs
// to the jsdom project, where SSR is false and those writes land in a real (if virtual)
// document. `server` is for the half node runs itself, where ssr semantics are the honest ones.
const aliases = { resolve: { tsconfigPaths: true } };

export default defineConfig({
  test: {
    projects: [
      {
        ...aliases,
        test: {
          name: 'browser',
          environment: 'jsdom',
          include: [
            'blocks/**/*.test.{ts,tsx}',
            'constants/**/*.test.ts',
            'store/**/*.test.{ts,tsx}',
            'utils/**/*.test.ts',
          ],
        },
      },
      {
        ...aliases,
        test: {
          name: 'server',
          environment: 'node',
          include: ['server/**/*.test.mts'],
        },
      },
    ],
  },
});
