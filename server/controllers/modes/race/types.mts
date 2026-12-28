// types only, so the cycle this closes with Race never exists at runtime

import type { Socket } from 'socket.io';

import type { LanguageName } from '../../../../constants/languages/types.ts';
import type { Adjective } from '../../../../constants/race.ts';
import type { RaceResult } from '../../../queries/race.mts';
import type Race from './Race.mts';

// the handshake hangs both straight off the socket, and everything downstream reads them from there
export interface RaceSocket extends Socket {
  participant: string;
  type: 'user' | 'anonymous';
}

type ParticipantType = RaceSocket['type'];

// 'endend' is a typo, and load-bearing: it is the value every client compares against
export type RaceStatus = 'created' | 'waiting for racers'
  | 'final countdown' | 'start' | 'ongoing' | 'endend';

export interface RaceOptions {
  id: string;
  type: string;
  language: LanguageName;
  text: string;
  // which catalogue row the text came from, so a finished race can be saved as a session the way a
  // practice run is
  textId: number;
  // how the store is told to forget a finished race, so that `Race` does not know where races are
  // kept
  onEnd?: (race: Race) => void;
  // what the race came to, handed over at the flag. see `Race.results` for why it is no import
  onResults?: (results: RaceResult[]) => void;
}

export interface RacerOptions {
  participant: string;
  // only a 'user' gets a saved result. the socket calls it `type`, which on a `Racer` is the method
  // that types
  participantType: ParticipantType;
  socket: RaceSocket;
  text: string;
  race: Race;
  animal: string;
  adjective: Adjective;
}

// one row of the leaderboard the client draws
export interface RacerView {
  // opaque, and scoped to this race. never the account id or the anonymous cookie token: this goes
  // out to every other racer in the room
  id: string;
  // the first word of their name, as an id: each reader puts the name together in their own
  // language, see useRacerName
  adjective: Adjective;
  // which drawing is theirs, and the second word of their name, so the picture and the name cannot
  // say different animals
  animal: string;
  // milliseconds from the starting gun, and there only once they crossed the line, which is also
  // the only thing that tells a finisher from a racer still going
  time?: number;
  progress: number;
  // how many keystrokes they got wrong, as the client counted them: a typo never leaves the browser
  // as text, so this is reported rather than observed. nothing is decided by it
  errors: number;
  // the socket went away mid-race: they keep their lane and their progress, but nobody waits for
  // them for long, and one who comes back takes the lane up again. a racer who leaves a lobby is
  // removed from it instead
  dropped?: boolean;
}

// what `move` broadcasts on top of the status
export interface MovePayload {
  counter?: number;
  users?: RacerView[];
}

// and what a racer joining is handed back — the same thing plus its own progress
export interface RacerData extends MovePayload {
  status: RaceStatus;
  typed: string;
  rest: string;
  // here so that the client can file the run as a typing session: only it saw the typos, so only it
  // can write one
  textId: number;
  users: RacerView[];
  // which of `users` is the one asking — the client cannot see its own account id there
  you: string;
  // milliseconds since the gun, and there only once it has gone off. an age rather than a
  // timestamp: the client anchors its own clock to it, so a browser ten minutes out still reads
  // every lane's speed right, and a racer who reloaded mid-race gets the anchor back
  elapsed?: number;
}
