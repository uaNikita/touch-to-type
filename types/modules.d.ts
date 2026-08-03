// @types/use-sync-external-store ships this declaration, but its package.json `exports`
// map does not list the subpath, so `moduleResolution: bundler` cannot reach it through
// the specifier the runtime needs. the shape below is that declaration, inlined
declare module 'use-sync-external-store/shim/with-selector.js' {
  export function useSyncExternalStoreWithSelector<Snapshot, Selection>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => Snapshot,
    getServerSnapshot: undefined | null | (() => Snapshot),
    selector: (snapshot: Snapshot) => Selection,
    isEqual?: (a: Selection, b: Selection) => boolean,
  ): Selection;

  const withSelector: {
    useSyncExternalStoreWithSelector: typeof useSyncExternalStoreWithSelector;
  };

  export default withSelector;
}

// eslint-plugin-jsx-a11y ships no declaration and there is no @types package for it.
// eslint.config.mjs is the only file that imports it, and only to spread one flat config
declare module 'eslint-plugin-jsx-a11y' {
  const plugin: { flatConfigs: Record<string, unknown> };

  export default plugin;
}
