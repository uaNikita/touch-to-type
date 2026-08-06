import type { Socket } from 'socket.io-client';

import type { LetterMastery, LetterTally } from './learn';

// the five slices seeded from here. `main` is the sixth and is not in this file: nothing
// merges into it from outside, so the store is where it is described

// which mode a *saved session* was typed in, and nothing else. it used to double as a stored
// preference — "the mode you were last in" — which no page needed and which could only ever
// disagree with the url you were actually on; that is gone, column and all. this one has to be
// recorded, because a session outlives its page and the statistic filter has no other way to
// know what it was.
//
// `practice` was `text` while the texts were the visitor's own. it is a drill over shipped
// content now, so the name changed everywhere at once — a mode meaning one thing in the database
// and another in the store is a trap nobody finds until a filter quietly matches nothing.
//
// `learn` was `syllable` for the same reason: the mode that generated nonsense out of scraped
// syllables became the one that walks the alphabet a letter at a time, and the sessions it has
// already written are its own history. the migration renames them rather than leaving rows
// filed under a mode no page offers
export type UserMode = 'learn' | 'practice' | 'game';

// one entry per distinct character of a session. a count is absent rather than zero
// until a touch of that kind happens
export interface Press {
  character: string;
  hits?: number;
  typos?: number;
  // summed time-to-press, so the average is totalMs / (hits + typos). absent until the
  // second keystroke of the session: the first has nothing to be measured from
  totalMs?: number;
}

// what arrived instead of what the lesson asked for, counted per pair. `presses` can say a
// character was missed; only this says what was hit in its place
export interface Confusion {
  expected: string;
  actual: string;
  count: number;
}

export interface Session {
  mode: UserMode;
  keyboard: string;
  start: number;
  end: number;
  presses: Press[];
  confusions: Confusion[];
  // which catalogue text was typed, when the session was a text-mode run
  textId?: number | null;
}

export interface Metronome {
  on: boolean;
  interval: number;
}

export interface UserState {
  id: string | null;
  email: string | null;
  name: string | null;
  bio: string | null;
  keyboard: string;
  hiddenChars: boolean;
  metronome: Metronome;
  // null until the sessions arrive — from the server, the cookie or localStorage
  statistic: Session[] | null;
}

// what is left of it. the access and refresh tokens lived here until better-auth replaced
// them with an httpOnly session cookie — which javascript cannot read, so there is nothing
// for the store to hold and nothing to serialize into the page. whether a visitor is signed
// in is `user.id`, not the presence of a token.
//
// the anonymous token is not a credential: it identifies a spectator to the race socket
export interface FetchState {
  anonymousToken: string | null;
}

// the run in progress: which catalogue text is being typed, and that text split at the caret.
// it is not the catalogue — those rows are shipped content and reach the page through a route
// loader — and it deliberately outlives nothing: where the caret got to stops mattering the
// moment the run ends, which is also when the session is written.
//
// `rest` rather than the old `last`, so both modes name the same thing the same way:
// syllable.lesson has carried `typed`/`rest` all along
export interface PracticeState {
  id: number | null;
  typed: string;
  rest: string;
}

// what the learn mode has to remember between lessons. `level` and `letters` are the
// visitor's progress — the server owns them, and this is a copy that the browser keeps up to
// date so the bar can move before the request lands. `lesson` is what is being typed right
// now, and `tally` is what this one lesson has scored so far: it is the delta the server is
// sent at the end, which is why it is counted separately from the session statistic
export interface LearnState {
  level: number;
  letters: LetterMastery[];
  lesson: {
    typed: string;
    rest: string;
  };
  tally: LetterTally[];
}

export interface RaceState {
  // the id of the race being watched, if any
  active?: string | null;
  // the live socket.io client, and the one thing in the store that would not survive
  // JSON. it never has to: nothing sets it outside the browser
  socket?: Socket;
}

export interface DefaultState {
  fetch: FetchState;
  user: UserState;
  practice: PracticeState;
  learn: LearnState;
  race: RaceState;
}

// if value null that's that data can be stored in localStorage
export const defaults: DefaultState = {
  fetch: {
    anonymousToken: null,
  },
  user: {
    id: null,

    email: null,

    name: null,

    bio: null,

    keyboard: 'english',

    hiddenChars: true,

    metronome: {
      on: false,
      interval: 1200,
    },

    statistic: null,
  },
  practice: {
    id: null,

    typed: '',

    rest: '',
  },
  learn: {
    // the first level, with nothing typed yet. a signed-in visitor's own progress replaces
    // both the moment /api/user answers; an anonymous one's comes out of the temp cookie
    level: 1,

    letters: [],

    lesson: {
      typed: '',
      rest: '',
    },

    tally: [],
  },
  race: {
    active: undefined,
  },
};

// the branches localStorage is allowed to replace wholesale, applied only when the
// `tt_ls` cookie says the browser has none of its own.
//
// `text` used to be here too, with two demo texts in it, because an anonymous visitor's texts
// existed nowhere else. the catalogue is shipped content now and the same rows for everybody,
// so there is nothing of the text mode left to seed a browser with
export const defaultsWhichCanBeOverwrittenByLS: {
  user: Pick<UserState, 'statistic'>;
} = {
  user: {
    statistic: [],
  },
};
