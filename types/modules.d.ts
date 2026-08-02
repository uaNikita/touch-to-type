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
