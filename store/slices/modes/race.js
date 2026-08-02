import { defaults } from 'Constants/defaultState';

const initialState = () => ({ ...defaults.race });

export default ({ patch, reset }) => ({
  race: initialState(),

  clearRaceState: () => reset(initialState()),

  setRace: id => patch({ active: id }),

  // the live socket.io client. it is the one thing in the store that would not survive
  // JSON, and it never has to: nothing sets it outside the browser
  setSocket: socket => patch({ socket }),
});
