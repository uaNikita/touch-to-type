import { defaults } from 'constants/defaultState';
import type { RaceState } from 'constants/defaultState';

import type { RaceActions, Slice, SliceApi } from '../../types';

const initialState = (): RaceState => ({ ...defaults.race });

export default ({ patch, reset }: SliceApi<'race'>): Slice<'race', RaceActions> => ({
  race: initialState(),

  clearRaceState: () => reset(initialState()),

  setRace: id => patch({ active: id }),

  // the live socket.io client. it is the one thing in the store that would not survive
  // JSON, and it never has to: nothing sets it outside the browser
  setSocket: socket => patch({ socket }),
});
