import { createContext, useContext } from 'react';
import { shallow } from 'zustand/shallow';
import { useStoreWithEqualityFn } from 'zustand/traditional';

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
import { createUserActions } from './slices/user';
import type { UserActions } from './slices/user';
import type { AppStore, StoreData, UserResponse } from './types';
import type { KeyboardName } from 'constants/languages/types';

// through context rather than imported: the server builds a store per request, and two of them must
// never see each other
export const StoreContext = createContext<AppStore | null>(null);

const useStore = (): AppStore => {
  const store = useContext(StoreContext);

  if (!store) {
    throw new Error('useStore was called outside StoreContext');
  }

  return store;
};

// shallow, so a slice changing elsewhere does not re-render a component. that is why this is
// zustand/traditional: zustand/react compares with Object.is, and a selector that builds an object
// would re-render on every action.
//
// the server snapshot is getInitialState, the state the store was created with, which is why
// root.tsx creates it from the state the page was rendered with
export const useSelector = <T,>(selector: (state: StoreData) => T): T => (
  useStoreWithEqualityFn(useStore(), selector, shallow)
);

// no subscription: `actionsFor` keeps one bag per store, so an action is safe in a dependency array
const useDomainActions = <T,>(create: ActionsFactory<T>): T => actionsFor(useStore(), create);

export const useMainActions = (): MainActions => useDomainActions(createMainActions);

export const useUserActions = (): UserActions => useDomainActions(createUserActions);

export const useFetchActions = (): FetchActions => useDomainActions(createFetchActions);

export const useRaceActions = (): RaceActions => useDomainActions(createRaceActions);

export const usePracticeActions = (): PracticeActions => useDomainActions(createPracticeActions);

export const useLearnActions = (): LearnActions => useDomainActions(createLearnActions);

// what store/bootstrap.ts does to the whole app. a factory, so its bag is kept like a domain's
const createAppActions = (store: AppStore) => ({
  init: () => init(store),
  changeKeyboard: (keyboard: KeyboardName) => changeKeyboard(store, keyboard),
  carryOver: () => carryOver(store),
  clearAppData: () => clearAppData(store),
  getData: () => getData(store),
  setData: (data: UserResponse) => setData(store, data),
});

export const useAppActions = () => useDomainActions(createAppActions);
