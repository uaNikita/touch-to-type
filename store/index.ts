import _ from 'lodash';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';

import createMain from './slices/main';
import createUser from './slices/user';
import createFetch from './slices/fetch';
import createPractice from './slices/modes/practice';
import createLearn from './slices/modes/learn';
import createRace from './slices/modes/race';

import type {
  AppStore, PreloadedState, SliceApi, Store, StoreActions, StoreData,
} from './types';

const slices = {
  main: createMain,
  user: createUser,
  fetch: createFetch,

  // modes
  practice: createPractice,
  learn: createLearn,
  race: createRace,
};

// the composition is dynamic — one factory per key, each with its own slice type — so
// this one boundary is loosened on purpose. each factory is typed where it is defined,
// which is the only place a mistake could actually be made
type AnySliceFactory = (api: SliceApi<keyof StoreData>) => Partial<Store>;

type SetState = (partial: Partial<Store> | ((state: Store) => Partial<Store>)) => void;

type StoreRef = StoreApi<Store>;

// actions being flat is what lets any of them reach any other, and the price is that a name
// has to be unique across every slice — a later one would otherwise overwrite an earlier
// one's and nothing would say so. this is what says so: the collision is deterministic, so
// throwing here means it surfaces on the first store ever built rather than as an action
// that quietly does the wrong thing
const claim = (store: Store, slice: Partial<Store>, sliceKey: string): Store => {
  Object.keys(slice).forEach(key => {
    if (key in store) {
      throw new Error(
        `store: slice '${sliceKey}' redefines '${key}', which an earlier slice already owns. `
        + 'action names are flat and have to be unique across all of them.',
      );
    }
  });

  return Object.assign(store, slice);
};

// a slice's data lives under its own key and its actions sit flat beside it, so any
// action reaches any other through get() and no slice has to import another. only the
// data survives JSON.stringify, which is what the page carries over to the browser
const composeSlices = (set: SetState, get: () => Store, store: StoreRef): Store => (
  Object.entries(slices).reduce((composed, [key, create]) => {
    const sliceKey = key as keyof StoreData;

    // zustand's own set signature, narrowed to one slice: an object or a function of the
    // current slice, either way merged over what is there
    const patch: SliceApi<keyof StoreData>['patch'] = value => set(state => ({
      [sliceKey]: {
        ...state[sliceKey],
        ...(_.isFunction(value) ? value(state[sliceKey]) : value),
      },
    } as Partial<Store>));

    return claim(composed, (create as AnySliceFactory)({
      patch,
      reset: value => set({ [sliceKey]: value } as Partial<Store>),
      get,
      store,
    }), sliceKey);
  }, {} as Store)
);

// one store per request on the server, one per page in the browser. the throttled
// fetches each slice sets up are per-store for the same reason: at module level a
// signed-in visitor's save would swallow the next visitor's
export const createAppStore = (preloadedState?: Partial<StoreData>): AppStore => {
  const store = createStore<Store>((set, get, api) => ({
    ...composeSlices(set, get, api),

    // spread into the initializer rather than applied with setState afterwards, so that
    // getInitialState() answers with the seed rather than with an empty store.
    // cloned because the server seeds this straight out of constants/defaultState and
    // mergeState passes arrays through by reference: without the clone the store's
    // `entities` *is* the constant's array, and one stray push outlives the request
    ..._.cloneDeep(preloadedState),
  })) as AppStore;

  // no action is ever replaced, so the bag is built once. that stable identity is what
  // lets useActions() skip subscribing and lets an action sit in a dependency array
  store.actions = _.pickBy(store.getState(), _.isFunction) as unknown as StoreActions;

  return store;
};

// what the page carries over to the browser. JSON.stringify would drop the actions on
// its own, but naming the data keys says so rather than leaving it to be noticed
// the cast is the one thing _.pick cannot know: race.socket is in the slice it picks, but this
// only ever runs on the server and nothing sets a socket there. PreloadedState says so
export const serialize = (store: AppStore): PreloadedState => (
  _.pick(store.getState(), Object.keys(slices) as (keyof StoreData)[]) as PreloadedState
);
