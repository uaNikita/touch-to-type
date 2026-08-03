// the race mode's own vocabulary. types only, so the file emits nothing and the
// cycle it closes with Race never exists at runtime

import type { Socket } from 'socket.io';

import type { Race } from './Race.cts';

// the handshake parser hangs the participant id and what kind of visitor it belongs
// to straight off the socket, and everything downstream reads them from there
export interface RaceSocket extends Socket {
  participant: string;
  type: 'user' | 'anonymous';
}

export type RaceStatus =
  | 'created'
  | 'waiting at least one more racer'
  | 'waiting for racers'
  | 'final countdown'
  | 'start'
  | 'ongoing'
  // a typo, and load-bearing: it is the value every client compares against
  | 'endend';

export interface RaceOptions {
  id: string;
  type: string;
  language: string;
  text: string;
}

export interface RacerOptions {
  id: string;
  type: RaceSocket['type'];
  socket: RaceSocket;
  text: string;
  race: Race;
  transport: string;
}

// one row of the leaderboard the client draws
export interface RacerView {
  id: string;
  transport: string;
  start: number;
  end?: number;
  progress: number;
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
  users: RacerView[];
}
