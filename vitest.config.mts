import { defineConfig } from 'vitest/config';

// its own file rather than a `test` key in vite.config.mjs, because that config is now built
// around react-router's plugin — which transforms route modules and has no business running
// here. all either project needs from it is the path aliases.
//
// **two projects, and the split is what decides `import.meta.env.SSR`.** vitest derives the
// transform mode from the environment: node means ssr, and the store's two isomorphic guards
// (`processAction`, `requestJSON`) then short-circuit — so under a single node project no test
// could ever reach the half of the store that writes a cookie, and one that asserted on it
// would pass without executing it. anything isomorphic therefore belongs to the jsdom project,
// where SSR is false and those writes land in a real (if virtual) document. `server` is for the
// half node runs itself, where ssr semantics are the honest ones.
const aliases = { resolve: { tsconfigPaths: true } };

export default defineConfig({
  test: {
    // **threads rather than the default `forks`, and it is a fix rather than a preference.**
    // vitest starts one worker per test file and waits on a handshake with a timeout it does
    // not expose. a forked *process* on windows is slow enough to miss it — spawning six of
    // them, each booting jsdom, failed roughly one run in three with `Failed to start forks
    // worker … Timeout waiting for worker to respond`, and a run that fails that way still
    // reports the project that did start as passing. that is the dangerous half: 94 tests
    // silently not run, under a green-looking summary.
    //
    // nothing here needs a process of its own — no native module, no `process.chdir`, no
    // module-level state shared across files — and a worker thread starts in a fraction of the
    // time while keeping the same per-file isolation. measured: environment setup went from
    // 9–283 s to steady single digits
    pool: 'threads',

    projects: [
      {
        ...aliases,
        test: {
          name: 'browser',
          environment: 'jsdom',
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
          include: ['server/**/*.test.mts'],
        },
      },
    ],
  },
});
