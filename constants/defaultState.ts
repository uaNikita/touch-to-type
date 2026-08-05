import type { Socket } from 'socket.io-client';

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
// and another in the store is a trap nobody finds until a filter quietly matches nothing
export type UserMode = 'syllable' | 'practice' | 'game';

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

export type SyllableMode = 'fingers' | 'free';

export interface FingersOptions {
  maxLettersInWord: number;
  // how many finger groups of getFingersSet the lesson draws on. null until init()
  setSize: number | null;
}

export interface FreeOptions {
  maxLettersInWord: number;
  // null until init()
  letters: string[] | null;
}

// `example` is the mode's own generated lesson, kept so that switching modes does not
// have to generate a new one; `lesson` is the one actually being typed
export interface SyllableState {
  mode: SyllableMode;
  lesson: {
    typed: string;
    rest: string;
  };
  fingers: {
    options: FingersOptions;
    example: string;
  };
  free: {
    options: FreeOptions;
    example: string;
  };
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
  syllable: SyllableState;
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
  syllable: {
    // fingers, free,
    mode: 'fingers',

    lesson: {
      typed: '',
      rest: '',
    },

    fingers: {
      options: {
        maxLettersInWord: 5,
        // will be updated after init()
        setSize: null,
      },
      example: '',
    },

    free: {
      options: {
        maxLettersInWord: 5,
        // will be updated after init()
        letters: null,
      },
      example: '',
    },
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
