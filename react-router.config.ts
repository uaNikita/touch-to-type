import type { Config } from '@react-router/dev/config';

// app/ holds root.tsx, routes.ts and the route modules themselves — routes/ is where a page
// lives, not a tree of re-exports pointing somewhere else.
//
// **this may not be `'.'` again.** react-router watches [root, appDirectory] for the config
// and the route tree, and its ignore rule keeps anything whose directory is under appDirectory
// — so with the repo root as the app directory nothing is ignored, node_modules included.
// Measured: 28.5 s to walk it at startup against 1 ms for app/, and every file vite's dep
// optimizer wrote counted as an app file changing, which reloaded the config and invalidated
// the module graph mid-render. The first page took 48 s and logged 267 config reloads.
export default {
  appDirectory: 'app',
  ssr: true,
} satisfies Config;
