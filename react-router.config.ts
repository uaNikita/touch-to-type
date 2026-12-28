import type { Config } from '@react-router/dev/config';

// **`appDirectory` may not be `'.'`.** react-router watches [root, appDirectory], and its ignore
// rule keeps anything under appDirectory, so with the repo root nothing is ignored, node_modules
// included. measured: 28.5 s to walk it at startup against 1 ms for app/, and every file vite's dep
// optimizer writes reloads the config and invalidates the module graph mid-render
export default {
  appDirectory: 'app',
  ssr: true,
} satisfies Config;
