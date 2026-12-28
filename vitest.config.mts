import { defineConfig } from 'vitest/config';

// a current directory spelled `c:\` rather than `C:\` cannot run a single test, so it stops here in
// words that say why. node keys a module by its url, case and all, so vitest's worker and a test's
// own `import 'vitest'` load two copies, and every file fails with `Cannot read properties of
// undefined (reading 'config')`. vs code spells the workspace `c:\`, so a shell it opens can start
// there. `root` does not help (vitest-dev/vitest#5251)
const cwd = process.cwd();

if (/^[a-z]:/.test(cwd)) {
  throw new Error(
    `vitest cannot start from ${cwd}: with a lowercase drive letter it loads itself twice and `
    + `every test fails. Re-enter the directory as ${cwd[0].toUpperCase()}${cwd.slice(1)} — in `
    + 'git bash, cd / and then back — and run it again.',
  );
}

// its own file rather than a `test` key in vite.config.mjs, whose react-router plugin transforms
// route modules and has no business running here. the path aliases are all a project needs from it.
//
// **two projects, and the split is what decides `import.meta.env.SSR`**, which vitest derives from
// the environment. under node it is true, and the store's two isomorphic guards (`processAction`,
// `requestJSON`) do nothing, so a test of what the store writes would pass without running it.
// anything isomorphic therefore belongs to `browser`, and `server` is for the half node runs itself
const aliases = { resolve: { tsconfigPaths: true } };

// threads rather than the default `forks`: a forked process on windows is slow enough to miss
// vitest's own start-up timeout, and a run where one project never started still reports the other
// as passing. nothing here needs a process of its own.
//
// it is written in each project, because a project does not take `pool` from the root `test` key
const pool = 'threads' as const;

// vitest gives a worker 60 seconds to say it has started, hardcoded, and on a cold machine more of
// them than this racing for the same modules miss it. with two, one pays for the cold read and the
// rest find it warm. the number is the same in both projects because vitest refuses two that differ
// without a `sequence.groupOrder` apiece
const maxWorkers = 2;

export default defineConfig({
  test: {
    projects: [
      {
        ...aliases,
        test: {
          name: 'browser',
          environment: 'jsdom',
          pool,
          maxWorkers,
          include: [
            'app/**/*.test.{ts,tsx}',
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
          pool,
          maxWorkers,
          include: ['server/**/*.test.mts'],
        },
      },
    ],
  },
});
