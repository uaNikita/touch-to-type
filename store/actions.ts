import * as _ from 'lodash-es';

import type { AppStore, StoreData } from './types';

export type ActionsFactory<T> = (store: AppStore) => T;

interface SliceWriter<K extends keyof StoreData> {
  // merges into the slice; takes an object, or a function of the slice
  patch: (
    value: Partial<StoreData[K]> | ((slice: StoreData[K]) => Partial<StoreData[K]>),
  ) => void;
  // replaces it whole
  reset: (value: StoreData[K]) => void;
}

// the only way a domain writes to its slice. through a function of the state, so two writes landing
// in the same tick cannot overwrite each other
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

// one bag per (store, factory) pair, for as long as the store is alive. actions go into dependency
// arrays, so their identity has to be stable, and react may throw a `useMemo` away. the WeakMap
// lets a request's actions be collected with its store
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
