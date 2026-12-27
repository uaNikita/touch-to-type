import type { Socket } from 'socket.io-client';
import type { StoreApi } from 'zustand/vanilla';

import { defaults } from 'constants/defaultState';
import type { RaceState } from 'constants/defaultState';

import { sliceWriter } from '../../actions';
import type { Slice, Store } from '../../types';

const initialState = (): RaceState => ({ ...defaults.race });

// the first slice whose actions are not in the store, and the shape the rest are headed
// towards: the data goes in, so that hydration and `serialize` still find it under its own
// key, and what changes it is an ordinary function over the store built below.
//
// what that buys is the flat namespace back. an action inside the store is a name no other
// slice may ever use — Learn and Practice both want `updateCharToType` and could not both have
// it, which is why `store/index.ts` needs a runtime guard against a collision at all. a name
// here is this module's own, and each of them is `updateCharToType` again.
export default (): Slice<'race'> => ({ race: initialState() });

export interface RaceActions {
  clearState: () => void;
  setRace: (id: string | null) => void;
  resumeRace: (id: string | null) => void;
  setStopped: (stopped: boolean) => void;
  setSocket: (socket: Socket) => void;
}

// built once per store — `store/react`'s `useRaceActions` is what does the building and the
// keeping. `setState` with a function of the state rather than a captured copy, for the same
// reason `patch` took one: two of these landing in the same tick must not overwrite each other
export const createRaceActions = (store: StoreApi<Store>): RaceActions => {
  const { patch, reset } = sliceWriter(store, 'race');

  return {
    clearState: () => reset(initialState()),

    setRace: id => patch({ active: id }),

    // what the server says of a visitor each time the connection comes up. "no race" is news to a
    // page that has none and to no other: it may be a result the server has since forgotten, still
    // being read, and a race that really is gone is the track's to find out
    resumeRace: id => patch(({ active }) => ({ active: id ?? active ?? null })),

    setStopped: stopped => patch({ stopped }),

    // the live socket.io client. it is the one thing in the store that would not survive
    // JSON, and it never has to: nothing sets it outside the browser
    setSocket: socket => patch({ socket }),
  };
};
