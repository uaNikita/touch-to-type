import * as _ from 'lodash-es';

import type { AppStore, StoreData } from './types';

// where every domain's actions are kept, since none of them live in the store.
//
// a factory is handed the store and answers with the bag its domain owns. this holds one bag
// per (store, factory) pair for as long as the store is alive, which is what makes the
// identity stable — the actions go into react dependency arrays, and a `useMemo` would not do
// since react may throw one away. the WeakMap is what lets a request's store on the server
// take its actions with it when it is collected.
//
// it lives here rather than in `store/react` because the react binding is not the only caller:
// the domains reach each other through it, and so does `store/bootstrap`, and all of them must
// get the same bag.

export type ActionsFactory<T> = (store: AppStore) => T;

interface SliceWriter<K extends keyof StoreData> {
  // merges into the slice, and takes either an object or a function of it
  patch: (
    value: Partial<StoreData[K]> | ((slice: StoreData[K]) => Partial<StoreData[K]>),
  ) => void;
  // replaces it whole
  reset: (value: StoreData[K]) => void;
}

// the two ways a domain writes to its own slice, and the only ones there are.
//
// `setState` takes a function of the whole state rather than a captured copy, so two writes
// landing in the same tick cannot overwrite each other
export const sliceWriter = <K extends keyof StoreData>(
  store: AppStore,
  key: K,
): SliceWriter<K> => ({
  patch: value => store.setState(state => ({
    [key]: {
      ...state[key],
      ...(_.isFunction(value) ? value(state[key]) : value),
    },
  } as Partial<StoreData>)),

  reset: value => store.setState({ [key]: value } as Partial<StoreData>),
});

const bags = new WeakMap<AppStore, Map<unknown, unknown>>();

export const actionsFor = <T>(store: AppStore, create: ActionsFactory<T>): T => {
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
