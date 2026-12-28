import type { Socket } from 'socket.io-client';

import { defaults } from 'constants/defaultState';
import type { RaceState } from 'constants/defaultState';

import { sliceWriter } from '../../actions';
import type { AppStore } from '../../types';

export const initialState = (): RaceState => ({ ...defaults.race });

export interface RaceActions {
  clearState: () => void;
  setRace: (id: string | null) => void;
  setSocket: (socket: Socket) => void;
}

export const createRaceActions = (store: AppStore): RaceActions => {
  const { patch, reset } = sliceWriter(store, 'race');

  return {
    clearState: () => reset(initialState()),

    setRace: id => patch({ active: id }),

    // the live socket.io client. it is the one thing in the store that would not survive
    // JSON, and it never has to: nothing sets it outside the browser
    setSocket: socket => patch({ socket }),
  };
};
