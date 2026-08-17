// the race mode's own vocabulary. types only, so the file emits nothing and the
// cycle it closes with Race never exists at runtime

import type { Socket } from 'socket.io';

import type { LanguageName } from '../../../../constants/languages/types.ts';
import type { RaceResult } from '../../../queries/race.mts';
import type Race from './Race.mts';

// the handshake parser hangs the participant id and what kind of visitor it belongs
// to straight off the socket, and everything downstream reads them from there
export interface RaceSocket extends Socket {
  participant: string;
  type: 'user' | 'anonymous';
}

// and what a racer can be. 'bot' is the one a socket never carries: a pacemaker has no
// handshake, and it is what keeps them out of `race_results` without a check of their own
export type ParticipantType = RaceSocket['type'] | 'bot';

// 'endend' is a typo, and load-bearing: it is the value every client compares against
export type RaceStatus = 'created' | 'waiting at least one more racer'
  | 'waiting for racers' | 'final countdown' | 'start' | 'ongoing' | 'endend';

export interface RaceOptions {
  id: string;
  type: string;
  language: LanguageName;
  text: string;
  // which catalogue row the text came from, so a finished race can be saved as a session the
  // way a practice run is. the race takes its text from `texts` rather than a corpus of its
  // own, which is what makes a race and a practice run comparable pieces of work
  textId: number;
  // how the store is told to forget a finished race. a callback rather than an import, so
  // `Race` knows nothing about where races are kept — see store.mts
  onEnd?: (race: Race) => void;
  // and what the race came to, handed over at the flag on the same terms and for one more
  // reason: a query import here would put a connection pool in the module graph of every test
  // that constructs a race
  onResults?: (results: RaceResult[]) => void;
}

export interface RacerOptions {
  participant: string;
  // what kind of thing the participant id belongs to. it is not called `type`, though the socket
  // it comes from calls it that: `Racer` has a `type()` method, and an option of that name is
  // silently dropped by the `_.defaults` the constructor is — which is fine for an option nobody
  // reads and a bug the moment one does. a saved result depends on this being right, and the bot
  // that has no socket at all is a third value of it
  participantType: ParticipantType;
  // absent for a racer nobody is behind. no such racer exists yet; the field is optional
  // because the bot that will be one has no socket to bind, and a Racer that requires one
  // could not be it
  socket?: RaceSocket;
  text: string;
  race: Race;
  animal: string;
  name: string;
}

// one row of the leaderboard the client draws
export interface RacerView {
  // opaque, and scoped to this race. it used to be `participant` — the account id, or the
  // anonymous cookie token the handshake accepts as identity — and that went out to every
  // other racer in the room, which made a race a place to collect one
  id: string;
  name: string;
  // which of the forty drawings is theirs, and the name above carries the same word — so the
  // picture and the name cannot say different animals. it was one of thirty transport icons,
  // handed out at random and unrelated to anything about the racer
  animal: string;
  // milliseconds from the starting gun, and there only once they crossed the line — which is
  // also the only thing that tells a finisher from a racer still going. it used to be `start`
  // and `end`, two epoch timestamps: `start` was when the racer joined the *lobby*, so anybody
  // who sat waiting for the countdown appeared to have taken that long over the text
  time?: number;
  progress: number;
  // the socket went away. they keep their lane and their progress, since that is a fact about
  // the race, but nobody waits for them to finish
  dropped?: boolean;
  // a pacemaker rather than a person, and the client says so on the lane. hiding it would make
  // every race look busier than it is, and a visitor who works it out afterwards has been
  // fooled rather than kept company
  bot?: boolean;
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
  // which catalogue row the text came from, so the client can file the run as a typing session
  // the way a practice run is. it goes down here rather than on a `move` because it is a fact
  // about the race and cannot change, and it goes down at all because the session has to be
  // written from the client: the server only ever saw the characters that were right
  textId: number;
  users: RacerView[];
  // which of `users` is the one asking. it used to match itself by its own account id, which
  // it can no longer see, and being told is better than being able to work it out
  you: string;
}
