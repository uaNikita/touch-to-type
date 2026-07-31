const PLUGIN_NAME = 'AssetManifestPlugin';

/**
 * Emits dist/asset-manifest.json describing which files each entrypoint needs,
 * in the order webpack wants them loaded. The SSR shell in server/index.js reads
 * it instead of hardcoding bundle filenames.
 */
module.exports = class AssetManifestPlugin {
  constructor({ fileName = 'asset-manifest.json' } = {}) {
    this.fileName = fileName;
  }

  apply(compiler) {
    const { Compilation, sources } = compiler.webpack;

    compiler.hooks.thisCompilation.tap(PLUGIN_NAME, compilation => {
      compilation.hooks.processAssets.tap(
        {
          name: PLUGIN_NAME,
          // last stage, so extracted CSS is already attached to the chunks
          stage: Compilation.PROCESS_ASSETS_STAGE_REPORT,
        },
        () => {
          const entrypoints = {};

          compilation.entrypoints.forEach((entrypoint, name) => {
            entrypoints[name] = entrypoint.getFiles();
          });

          compilation.emitAsset(
            this.fileName,
            new sources.RawSource(`${JSON.stringify({ entrypoints }, null, 2)}\n`),
          );
        },
      );
    });
  }
};
