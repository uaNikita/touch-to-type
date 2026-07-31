import fs from 'node:fs/promises';
import path from 'node:path';

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import autoprefixer from 'autoprefixer';
import { optimize } from 'svgo';

const root = import.meta.dirname;

// side-by-side with webpack's dist/ so both outputs can be compared
const outDir = path.join(root, 'dist-vite');

// webpack ran ImageMinimizerPlugin over the images CopyWebpackPlugin pulled in;
// vite copies publicDir verbatim, so run the same svgo pass over the result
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
    alias: {
      ReduxUtils: path.join(root, 'redux'),
      Blocks: path.join(root, 'blocks'),
      Static: path.join(root, 'static'),
      Constants: path.join(root, 'constants'),
      Utils: path.join(root, 'utils'),
      Client: path.join(root, 'client'),
      Server: path.join(root, 'server'),
    },
  },

  define: {
    BROWSER: String(!isSsrBuild),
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

  build: {
    outDir,

    // the client build runs first and lays down the assets; the ssr bundle shares
    // the same outDir and must not wipe or re-copy them
    emptyOutDir: !isSsrBuild,
    copyPublicDir: !isSsrBuild,

    // no index.html here — the express shell reads this to emit its own tags
    manifest: !isSsrBuild,

    // webpack's file-loader never inlined anything
    assetsInlineLimit: 0,

    rollupOptions: isSsrBuild
      ? {
        output: {
          format: 'cjs',
          entryFileNames: 'compiledServer.js',
        },
      }
      : {
        input: path.join(root, 'client', 'entry.jsx'),
      },
  },
}));
