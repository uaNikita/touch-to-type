import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';
import autoprefixer from 'autoprefixer';

const root = import.meta.dirname;

// react-router's plugin owns the outputs: build/client for the browser and build/server for the ssr
// bundle, whose entry is named below. there is no index.html, since app/root.tsx draws the document

export default defineConfig({
  root,

  resolve: {
    // the path aliases are the `paths` table in tsconfig.json and nowhere else
    tsconfigPaths: true,
  },

  environments: {
    ssr: {
      build: {
        // the express app, not a react entry. the route modules come in through
        // virtual:react-router/server-build, and server/index.mts is not here: node runs that
        // itself
        rolldownOptions: { input: './server/app.mts' },
      },

      resolve: {
        // react-day-picker ships esm and cjs side by side. left external it is reached through the
        // cjs half, whose named exports vite cannot see, so `{ DayPicker }` fails at import
        noExternal: ['react-day-picker'],
      },
    },
  },

  css: {
    modules: {
      // hydration depends on the ssr markup and the client's stylesheet agreeing on class names, so
      // this may not differ between the two builds
      generateScopedName: '[name]__[local]___[hash:base64:5]',
    },
    postcss: {
      plugins: [autoprefixer()],
    },
  },

  // the tests read vitest.config.mts instead
  plugins: [
    reactRouter(),
  ],

  build: {
    // every asset stays a real file rather than a data uri. the content security policy counts on
    // it: it allows no `data:` for images or fonts (server/app.mts)
    assetsInlineLimit: 0,
  },
});
