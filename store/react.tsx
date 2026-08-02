import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import useSyncExternalStoreExports from 'use-sync-external-store/shim/with-selector.js';
import { shallow } from 'zustand/shallow';

import type { AppStore, Store, StoreActions } from './types';

const { useSyncExternalStoreWithSelector } = useSyncExternalStoreExports;

// the store is reached through context rather than imported, because the server builds
// a fresh one per request and two of them must never see each other
const StoreContext = createContext<AppStore | null>(null);

export const StoreProvider = ({ store, children }: { store: AppStore; children: ReactNode }) => (
  <StoreContext value={store}>{children}</StoreContext>
);

export const useStore = (): AppStore => {
  const store = useContext(StoreContext);

  if (!store) {
    throw new Error('useStore was called outside StoreProvider');
  }

  return store;
};

// getState for the server snapshot as well, not zustand's own useStore or
// useStoreWithEqualityFn: both pass getInitialState, which is frozen at the moment the
// store was built, and server/index.js seeds it and then runs init() and getData()
// before rendering — every selector would read an empty store.
// shallow, so a slice changing elsewhere does not re-render a component whose own
// selection came out the same
export const useSelector = <T,>(selector: (state: Store) => T): T => {
  const store = useStore();

  return useSyncExternalStoreWithSelector(
    store.subscribe,
    store.getState,
    store.getState,
    selector,
    shallow,
  );
};

// the actions keep their identity for the store's whole life, so reading them needs no
// subscription — and the bag is stable, which makes it safe in a dependency array
export const useActions = (): StoreActions => useStore().actions;
