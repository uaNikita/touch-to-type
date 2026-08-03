import fs from 'node:fs/promises';
import path from 'node:path';

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import autoprefixer from 'autoprefixer';
import { optimize } from 'svgo';

const root = import.meta.dirname;

const outDir = path.join(root, 'dist');

// publicDir is copied verbatim and never goes through the bundler, so the images
// in it get their only minification pass here, in place, after the copy
const minifyPublicSvg = () => ({
  name: 'minify-public-svg',
  apply: 'build',

  async closeBundle() {
    const dir = path.join(outDir, 'images');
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

export default defineConfig(({ isSsrBuild }) => ({
  root,

  // stays set for the ssr build too, otherwise every root-relative url() in css
  // warns about being unresolvable — but see build.copyPublicDir below
  publicDir: path.join(root, 'public'),

  resolve: {
    // the path aliases are the `paths` table in tsconfig.json and nowhere else, so tsc,
    // the editor, eslint and both bundles read one declaration. this is a top-level
    // option rather than a per-environment one, and covers the dev server too
    tsconfigPaths: true,
  },

  // the top-level value is the client's — an environments.client.define is not
  // applied by the dev server, which would leave BROWSER undefined in the browser
  // split per environment rather than keyed off isSsrBuild, because middleware mode
  // has no ssr *build* and ssrLoadModule still has to see BROWSER as false. builds
  // inline the value; the dev client instead gets it as a global from /@vite/env
  environments: {
    client: { define: { BROWSER: 'true' } },
    ssr: {
      define: { BROWSER: 'false' },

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

  plugins: [
    react(),
    ...(isSsrBuild ? [] : [minifyPublicSvg()]),
  ],

  // vitest reads this file, so the aliases and BROWSER are already right. the store is
  // isomorphic but node-only to test — nothing here renders — and the two browser globals
  // its persistence half writes to are stubbed in vitest.setup.ts rather than paid for
  // with a whole dom implementation
  test: {
    environment: 'node',
    include: ['**/*.test.ts', '**/*.test.tsx'],
    setupFiles: ['./vitest.setup.ts'],
  },

  define: {
    // vitest builds neither environment, so it never sees the per-environment define
    // below and BROWSER would be a ReferenceError the first time fetch.ts reads it
    ...(process.env.VITEST ? { BROWSER: 'false' } : {}),
  },

  build: {
    outDir,

    // both builds write here and `npm run dev` reruns them independently, so
    // neither may wipe the other's output — `npm run build` cleans up front
    emptyOutDir: false,

    // the ssr bundle shares outDir with the client one and must not re-copy assets
    copyPublicDir: !isSsrBuild,

    // no index.html here — the express shell reads this to emit its own tags
    manifest: !isSsrBuild,

    // every asset stays a real file: fonts are too big to inline anyway and the
    // transport svgs are referenced by root-relative url, so base64 buys nothing
    assetsInlineLimit: 0,

    rolldownOptions: isSsrBuild
      ? {
        output: {
          // esm, like everything else node runs here — package.json says "type":
          // "module", so a .js emitted as commonjs would not even parse
          format: 'es',
          entryFileNames: 'compiledServer.js',
        },
      }
      : {
        input: path.join(root, 'client', 'entry.tsx'),

        output: {
          // keep dependencies in their own chunk so app edits don't invalidate them
          advancedChunks: {
            groups: [
              {
                name: 'vendor',
                test: /[\\/]node_modules[\\/]/,
              },
            ],
          },
        },
      },
  },
}));
