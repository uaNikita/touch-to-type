import { createContext, useContext } from 'react';
import { shallow } from 'zustand/shallow';
import { useStoreWithEqualityFn } from 'zustand/traditional';

import { clearAppData, init } from './bootstrap';
import { createRaceActions } from './slices/modes/race';
import type { RaceActions } from './slices/modes/race';
import type { AppStore, Store, StoreActions } from './types';

// the store is reached through context rather than imported, because the server builds
// a fresh one per request and two of them must never see each other. react 19 renders a
// context itself, so there is no provider component here — root.tsx uses this one directly
export const StoreContext = createContext<AppStore | null>(null);

export const useStore = (): AppStore => {
  const store = useContext(StoreContext);

  if (!store) {
    throw new Error('useStore was called outside StoreContext');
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

// the same promise for a domain whose actions are built over the store rather than kept in
// it: one bag per store, made on first ask and kept for as long as the store is alive. a
// useMemo would not do — react may throw one away, and these go in dependency arrays.
//
// keyed by the factory as well as the store, so every domain that moves out of the slices
// shares this and gets its own bag. the map hangs off a WeakMap so a request's store on the
// server takes its actions with it when it is collected
const bags = new WeakMap<AppStore, Map<unknown, unknown>>();

const useDomainActions = <T,>(create: (store: AppStore) => T): T => {
  const store = useStore();

  let byFactory = bags.get(store);

  if (!byFactory) {
    byFactory = new Map();

    bags.set(store, byFactory);
  }

  if (!byFactory.has(create)) {
    byFactory.set(create, create(store));
  }

  return byFactory.get(create) as T;
};

export const useRaceActions = (): RaceActions => useDomainActions(createRaceActions);

// the two application-wide operations, which belong to no domain — see store/bootstrap.ts.
// a factory of its own so useDomainActions keys on it and hands back the same pair every time
const createAppActions = (store: AppStore) => ({
  init: () => init(store.getState),
  clearAppData: () => clearAppData(store.getState),
});

export const useAppActions = () => useDomainActions(createAppActions);
