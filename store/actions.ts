import type { StoreApi } from 'zustand/vanilla';

import type { Store } from './types';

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
