import _ from 'lodash';
import { createStore } from 'zustand/vanilla';

import createMain from './slices/main';
import createUser from './slices/user';
import createFetch from './slices/fetch';
import createText from './slices/modes/text';
import createSyllable from './slices/modes/syllable';
import createRace from './slices/modes/race';

const slices = {
  main: createMain,
  user: createUser,
  fetch: createFetch,

  // modes
  text: createText,
  syllable: createSyllable,
  race: createRace,
};

// a slice's data lives under its own key and its actions sit flat beside it, so any
// action reaches any other through get() and no slice has to import another. only the
// data survives JSON.stringify, which is what the page carries over to the browser
const composeSlices = (set, get) => Object.entries(slices).reduce((store, [key, create]) => {
  // zustand's own set signature, narrowed to one slice: an object or a function of the
  // current slice, either way merged over what is there
  const patch = value => set(state => ({
    [key]: { ...state[key], ...(_.isFunction(value) ? value(state[key]) : value) },
  }));

  return Object.assign(store, create({
    patch,
    reset: value => set({ [key]: value }),
    get,
  }));
}, {});

// one store per request on the server, one per page in the browser. the throttled
// fetches each slice sets up are per-store for the same reason: at module level a
// signed-in visitor's save would swallow the next visitor's
export const createAppStore = preloadedState => {
  const store = createStore((set, get) => ({
    ...composeSlices(set, get),

    // spread into the initializer rather than applied with setState afterwards, so that
    // getInitialState() answers with the seed rather than with an empty store.
    // cloned because the server seeds this straight out of constants/defaultState and
    // mergeState passes arrays through by reference: without the clone the store's
    // `entities` *is* the constant's array, and one stray push outlives the request
    ..._.cloneDeep(preloadedState),
  }));

  // no action is ever replaced, so the bag is built once. that stable identity is what
  // lets useActions() skip subscribing and lets an action sit in a dependency array
  store.actions = _.pickBy(store.getState(), _.isFunction);

  return store;
};

// what the page carries over to the browser. JSON.stringify would drop the actions on
// its own, but naming the data keys says so rather than leaving it to be noticed
export const serialize = store => _.pick(store.getState(), Object.keys(slices));
