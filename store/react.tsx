import { createContext, useContext } from 'react';
import { shallow } from 'zustand/shallow';
import { useStoreWithEqualityFn } from 'zustand/traditional';
import type { StoreApi } from 'zustand/vanilla';

import { actionsFor } from './actions';
import type { ActionsFactory } from './actions';
import {
  carryOver, changeKeyboard, clearAppData, getData, init, setData,
} from './bootstrap';
import { createFetchActions } from './slices/fetch';
import type { FetchActions } from './slices/fetch';
import { createMainActions } from './slices/main';
import type { MainActions } from './slices/main';
import { createLearnActions } from './slices/modes/learn';
import type { LearnActions } from './slices/modes/learn';
import { createPracticeActions } from './slices/modes/practice';
import type { PracticeActions } from './slices/modes/practice';
import { createRaceActions } from './slices/modes/race';
import type { RaceActions } from './slices/modes/race';
import type { AppStore, Store, StoreActions, UserResponse } from './types';
import type { KeyboardName } from 'constants/languages/types';

// the store is reached through context rather than imported, because the server builds
// a fresh one per request and two of them must never see each other. react 19 renders a
// context itself, so there is no provider component here — root.tsx uses this one directly
export const StoreContext = createContext<AppStore | null>(null);

const useStore = (): AppStore => {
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
// the server rendered and what hydration has to match
export const useSelector = <T,>(selector: (state: Store) => T): T => (
  useStoreWithEqualityFn(useStore(), selector, shallow)
);

// the actions keep their identity for the store's whole life, so reading them needs no
// subscription — and the bag is stable, which makes it safe in a dependency array
export const useActions = (): StoreActions => useStore().actions;

// a domain whose actions are built over the store rather than kept in it. `actionsFor` is
// what keeps the bag — one per store, stable for its whole life — and it is not react's, so
// store/bootstrap reaches the same bags this does
const useDomainActions = <T,>(create: ActionsFactory<T>): T => actionsFor(useStore(), create);

export const useMainActions = (): MainActions => useDomainActions(createMainActions);

export const useFetchActions = (): FetchActions => useDomainActions(createFetchActions);

export const useRaceActions = (): RaceActions => useDomainActions(createRaceActions);

export const usePracticeActions = (): PracticeActions => useDomainActions(createPracticeActions);

export const useLearnActions = (): LearnActions => useDomainActions(createLearnActions);

// the two application-wide operations, which belong to no domain — see store/bootstrap.ts.
// a factory of its own so the bag is kept and handed back like any other domain's
const createAppActions = (store: StoreApi<Store>) => ({
  init: () => init(store),
  changeKeyboard: (keyboard: KeyboardName) => changeKeyboard(store, keyboard),
  carryOver: () => carryOver(store),
  clearAppData: () => clearAppData(store),
  getData: () => getData(store),
  setData: (data: UserResponse) => setData(store, data),
});

export const useAppActions = () => useDomainActions(createAppActions);
