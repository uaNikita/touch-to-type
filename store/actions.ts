import * as _ from 'lodash-es';
import type { StoreApi } from 'zustand/vanilla';

import type { SliceWriter, Store, StoreData } from './types';

// where a domain's actions are kept once they stop living inside the store.
//
// a factory is handed the store and answers with the bag its domain owns. this holds one bag
// per (store, factory) pair for as long as the store is alive, which is what makes the
// identity stable — the actions go into react dependency arrays, and a `useMemo` would not do
// since react may throw one away. the WeakMap is what lets a request's store on the server
// take its actions with it when it is collected.
//
// it lives here rather than in `store/react` because the react binding is not the only caller:
// `store/bootstrap` reaches for a mode's clear action too, and must get the same bag.

export type ActionsFactory<T> = (store: StoreApi<Store>) => T;

// the pair a domain writes to its own slice with, and the same pair `SliceApi` hands a slice
// that still lives in the store — `composeSlices` builds its own through here too, so there is
// one definition of what writing to a slice means rather than one per side of that line.
//
// `setState` takes a function of the whole state rather than a captured copy, so two writes
// landing in the same tick cannot overwrite each other
export const sliceWriter = <K extends keyof StoreData>(
  store: StoreApi<Store>,
  key: K,
): SliceWriter<K> => ({
  patch: value => store.setState(state => ({
    [key]: {
      ...state[key],
      ...(_.isFunction(value) ? value(state[key]) : value),
    },
  } as Partial<Store>)),

  reset: value => store.setState({ [key]: value } as Partial<Store>),
});

const bags = new WeakMap<StoreApi<Store>, Map<unknown, unknown>>();

export const actionsFor = <T>(store: StoreApi<Store>, create: ActionsFactory<T>): T => {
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
