import fs from 'node:fs/promises';
import path from 'node:path';

import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';
import autoprefixer from 'autoprefixer';
import { optimize } from 'svgo';

const root = import.meta.dirname;

// react-router's plugin owns the outputs: build/client for the browser and build/server for the
// ssr bundle, whose entry is named below. there is no index.html and no manifest to walk — <Links>
// and <Scripts> in root.tsx emit the tags the express shell used to build by hand
const clientDir = path.join(root, 'build/client');

// publicDir is copied verbatim and never goes through the bundler, so the images
// in it get their only minification pass here, in place, after the copy
const minifyPublicSvg = () => ({
  name: 'minify-public-svg',
  apply: 'build',

  // both environments build in one `react-router build`, and only one of them copies public/
  /** @param {{ name: string }} environment */
  applyToEnvironment: environment => environment.name === 'client',

  async closeBundle() {
    const dir = path.join(clientDir, 'images');
    let files;

    try {
      files = await fs.readdir(dir, { recursive: true, withFileTypes: true });
    }
    catch {
      return;
    }

    await Promise.all(files
      .filter(file => file.isFile() && file.name.endsWith('.svg'))
      .map(async file => {
        const filePath = path.join(file.parentPath, file.name);
        const source = await fs.readFile(filePath, 'utf8');

        await fs.writeFile(filePath, optimize(source, {
          path: filePath,
          multipass: true,
        }).data);
      }));
  },
});

export default defineConfig({
  root,

  resolve: {
    // the path aliases are the `paths` table in tsconfig.json and nowhere else, so tsc,
    // the editor, eslint and both bundles read one declaration
    tsconfigPaths: true,
  },

  environments: {
    ssr: {
      build: {
        // the express app, not a react entry: it mounts the request handler and everything
        // around it, and the route modules come in through virtual:react-router/server-build.
        // server/index.mts is on the other side of this line — node runs that one itself
        rolldownOptions: { input: './server/app.mts' },
      },

      resolve: {
        // react-day-picker ships esm and cjs side by side. left external it is reached
        // through the cjs half, whose named exports vite cannot see, so `{ DayPicker }`
        // fails at import. bundling it picks the esm half and the named export resolves
        noExternal: ['react-day-picker'],
      },
    },
  },

  css: {
    modules: {
      // both builds hash the same files the same way, so ssr markup and client
      // stylesheet agree on class names — hydration depends on it
      generateScopedName: '[name]__[local]___[hash:base64:5]',
    },
    postcss: {
      plugins: [autoprefixer()],
    },
  },

  // the tests read vitest.config.mts instead, which is why nothing here has to know about them
  plugins: [
    reactRouter(),
    minifyPublicSvg(),
  ],

  build: {
    // every asset stays a real file rather than a data uri. what it was written for was the
    // webfonts (too big to inline) and the transport svgs (reached by a root-relative url, so
    // base64 bought nothing); both are gone, and the rule is kept because it is the one that
    // makes an asset's url predictable — which is what public/ is for
    assetsInlineLimit: 0,
  },
});
