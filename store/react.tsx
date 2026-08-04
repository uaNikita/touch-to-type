import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { shallow } from 'zustand/shallow';
import { useStoreWithEqualityFn } from 'zustand/traditional';

import type { AppStore, Store, StoreActions } from './types';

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

// shallow, so a slice changing elsewhere does not re-render a component whose own selection
// came out the same. that equality function is the whole reason this is zustand/traditional
// rather than zustand/react, whose useStore compares with Object.is and would re-render on
// every action for a selector that builds an object.
//
// the server snapshot it uses is getInitialState, which is the state the store was created
// with — and that is exactly what root.tsx seeds out of the root loader's data, so it is what
// the server rendered and what hydration has to match. this was a hand-rolled
// useSyncExternalStoreWithSelector passing getState for both snapshots, from when the store
// was seeded and *then* had init() run over it before rendering; nothing writes to the store
// during a render any more, so there is nothing left for that to have covered
export const useSelector = <T,>(selector: (state: Store) => T): T => (
  useStoreWithEqualityFn(useStore(), selector, shallow)
);

// the actions keep their identity for the store's whole life, so reading them needs no
// subscription — and the bag is stable, which makes it safe in a dependency array
export const useActions = (): StoreActions => useStore().actions;
