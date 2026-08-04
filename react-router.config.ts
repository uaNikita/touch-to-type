import type { Config } from '@react-router/dev/config';

// the repo root is the app directory, so a route module is the component's own
// index.tsx and routes.ts names it by the same path an import would — there is no
// parallel app/routes/ tree of re-exports to keep in step with blocks/
export default {
  appDirectory: '.',
  ssr: true,
} satisfies Config;
