import * as _ from 'lodash-es';
import { createStore } from 'zustand/vanilla';

import { initialState as main } from './slices/main';
import { initialState as user } from './slices/user';
import { initialState as fetch } from './slices/fetch';
import { initialState as practice } from './slices/modes/practice';
import { initialState as learn } from './slices/modes/learn';
import { initialState as race } from './slices/modes/race';

import type { AppStore, StoreData } from './types';

// the store holds data and nothing else, so it can be handed to the page as it is. what changes
// it is each slice's own `create<Slice>Actions`, built over the store — see ./actions.ts.
//
// one store per request on the server, one per page in the browser
export const createAppStore = (preloadedState?: Partial<StoreData>): AppStore => (
  createStore<StoreData>(() => ({
    main: main(),
    user: user(),
    fetch: fetch(),

    // modes
    practice: practice(),
    learn: learn(),
    race: race(),

    // spread into the initializer rather than applied with setState afterwards, so that
    // getInitialState() answers with the seed rather than with an empty store.
    // cloned because the server seeds this straight out of constants/defaultState and
    // mergeState passes arrays through by reference: without the clone the store's
    // `learn.letters` *is* the constant's array, and one stray push outlives the request
    ..._.cloneDeep(preloadedState),
  }))
);
