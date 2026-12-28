import type { Socket } from 'socket.io-client';

import { defaults } from 'constants/defaultState';
import type { RaceState } from 'constants/defaultState';

import { sliceWriter } from '../../actions';
import type { AppStore } from '../../types';

export const initialState = (): RaceState => ({ ...defaults.race });

export interface RaceActions {
  clearState: () => void;
  setRace: (id: string | null) => void;
  resumeRace: (id: string | null) => void;
  setSocket: (socket: Socket) => void;
}

export const createRaceActions = (store: AppStore): RaceActions => {
  const { patch, reset } = sliceWriter(store, 'race');

  return {
    clearState: () => reset(initialState()),

    setRace: id => patch({ active: id }),

    // what the server says of a visitor each time the connection comes up. "no race" is news to a
    // page that has none and to no other: it may be a result the server has since forgotten, still
    // being read, and a race that really is gone is the track's to find out
    resumeRace: id => patch(({ active }) => ({ active: id ?? active ?? null })),

    // the one thing in the store that would not survive JSON, and only the browser sets it
    setSocket: socket => patch({ socket }),
  };
};
