import * as _ from 'lodash-es';
import { createStore } from 'zustand/vanilla';

import { initialState as main } from './slices/main';
import { initialState as user } from './slices/user';
import { initialState as fetch } from './slices/fetch';
import { initialState as practice } from './slices/modes/practice';
import { initialState as learn } from './slices/modes/learn';
import { initialState as race } from './slices/modes/race';

import type { AppStore, StoreData } from './types';

// one store per request on the server, one per page in the browser. it holds data and nothing else:
// what changes it is each slice's own `create<Slice>Actions` (./actions.ts)
export const createAppStore = (preloadedState?: Partial<StoreData>): AppStore => (
  createStore<StoreData>(() => ({
    main: main(),
    user: user(),
    fetch: fetch(),

    practice: practice(),
    learn: learn(),
    race: race(),

    // in the initializer rather than set afterwards, so that getInitialState() answers with it:
    // that is what hydration compares the markup with. cloned, since the server seeds this straight
    // out of constants/defaultState and mergeState passes arrays through by reference
    ..._.cloneDeep(preloadedState),
  }))
);
