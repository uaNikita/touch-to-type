import { defineConfig } from 'vitest/config';

// **a current directory spelled `c:\` rather than `C:\` cannot run a single test, so it stops
// here in words that say why.** windows ignores the case of a drive letter and node does not: it
// keys a module by its url, so the runner vitest's worker starts through `file:///c:/…` and the
// one a test file's `import 'vitest'` reaches through `file:///C:/…` are two copies, and the
// test's was never started. vitest's own words for that are `Cannot read properties of undefined
// (reading 'config')` at the first `describe` of every file, which points nowhere near it. vs
// code spells the workspace `c:\`, so a shell it opens can start there. `root` does not help in
// either case — the worker's own path already carries the small letter (vitest-dev/vitest#5251)
const cwd = process.cwd();

if (/^[a-z]:/.test(cwd)) {
  throw new Error(
    `vitest cannot start from ${cwd}: with a lowercase drive letter it loads itself twice and `
    + `every test fails. Re-enter the directory as ${cwd[0].toUpperCase()}${cwd.slice(1)} — in `
    + 'git bash, cd / and then back — and run it again.',
  );
}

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

// **threads rather than the default `forks`, and it is a fix rather than a preference.**
// vitest starts one worker per test file and waits on a handshake with a timeout it does not
// expose. a forked *process* on windows is slow enough to miss it — spawning six of them, each
// booting jsdom, failed roughly one run in three with `Failed to start forks worker … Timeout
// waiting for worker to respond`, and a run that fails that way still reports the project that
// did start as passing: 94 tests silently not run, under a green-looking summary.
//
// nothing here needs a process of its own — no native module, no `process.chdir`, no
// module-level state shared across files — and a worker thread starts in a fraction of the time
// while keeping the same per-file isolation. measured: environment setup went from 9–283 s to
// steady single digits.
//
// **and it has to be written per project, which is what it looks like when it is not.** this
// sat on the root `test` key alone, where it reads as the setting for the whole run and is
// not — a project resolves its own pool, so both of them went on forking and the flake came
// back. the message says so in as many words: `Failed to start forks worker` out of a config
// whose only `pool` said threads
const pool = 'threads' as const;

// **and six workers starting at once is what still timed out.** vitest gives each worker 60
// seconds to answer that it has started, and that number is hardcoded — so the only lever is
// how many of them race for the same cold module graph. the first run after the machine has
// been doing something else takes 20–25 s where the next takes 3, and about one of those cold
// runs in three never answered at all: every file in the jsdom project failing with `Timeout
// waiting for worker to respond` while the one-file server project passed. two means one worker
// pays for the cold read and the rest find it warm, at the cost of a second or so on a run that
// is otherwise three.
//
// it is one number for both projects because vitest refuses two that differ without a
// `sequence.groupOrder` apiece — they share the pool, so the cap is over the run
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
