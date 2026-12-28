import type { Socket } from 'socket.io-client';

import type { AvatarName } from './avatars';
import type { KeyboardName } from './languages/types';
import type { ExamResult, LetterTally, ProgressByLanguage } from './learn';
import type { AnnouncedKind, LessonKind, OffRecordRun } from './lessonKinds';
import type { RunMetrics } from './metrics';

// `main` is the sixth slice and is not in this file: nothing merges into it from outside

// which mode a *saved session* was typed in, and not a preference: a session outlives its page, and
// the statistic filter has no other way to know.
//
// rename a mode everywhere at once, migration included, or a filter quietly matches nothing
export type UserMode = 'learn' | 'practice' | 'race';

// one entry per distinct character of a session. a count is absent rather than zero until a
// touch of that kind happens
export interface Press {
  character: string;
  hits?: number;
  typos?: number;
  // summed time to press, so the average is totalMs / (hits + typos)
  totalMs?: number;
  // keystrokes the clock could not speak for: the first of a run, and one after a pause past
  // MAX_PRESS_MS. only the browser keeps it: `sessionFrom` fills their time in and drops the count
  // before the session is sent
  untimed?: number;
}

// what arrived instead of what the lesson asked for, counted per pair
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
  // which catalogue text was typed, in Practice or a race
  textId?: number | null;
}

// milliseconds between beats. here rather than in the slider's props because three things need the
// same two numbers: the control, the controller that refuses a value outside them, and the
// column's own check constraint. 300 is about as fast as a beat is still a beat; 2000 is slow
// enough to walk a lesson to
export const METRONOME_MIN_MS = 300;

export const METRONOME_MAX_MS = 2000;

export const METRONOME_STEP_MS = 100;

// in per cent of the loudest it goes. there is no zero: silence is what the switch beside it is for
export const VOLUME_MIN = 10;

export const VOLUME_MAX = 100;

export const VOLUME_STEP = 10;

export interface Metronome {
  on: boolean;
  interval: number;
  volume: number;
}

// every value a settings field may hold. a list rather than a union, because a union is gone by run
// time and two things need it then: `PATCH /api/user`, which refuses anything outside it, and the
// check constraints in server/schema.mts. the types below are derived from it.
//
// `keyboard` is not here: its list is the layouts the app ships, KEYBOARD_NAMES
export const SETTING_VALUES = {
  theme: ['system', 'light', 'dark'],
  // which colours each theme wears: ours, or a well-known editor theme. each name is a rule in
  // _tokens.scss, and constants/palettes.test.ts holds the two lists together. a family keeps one
  // name in both: catppuccin is latte in the one and mocha in the other
  lightPalette: ['default', 'github', 'catppuccin', 'solarized', 'gruvbox'],
  darkPalette: ['default', 'github', 'catppuccin', 'gruvbox', 'solarized', 'dracula'],
  // `locale` is whichever unit the page's language counts in, until the visitor picks one
  speedUnit: ['locale', 'wpm', 'cpm'],
  lineFont: ['sans', 'serif', 'mono'],
  lineSize: ['small', 'regular', 'large'],
  lineWeight: [400, 600],
  lineWhitespaceMark: ['bar', 'bullet'],
  lineCaret: ['line', 'block', 'box', 'underline'],
  lineCaretMovement: ['jump', 'smooth'],
  keypadDesign: ['classic', 'plain', 'wash', 'temperature'],
  keypadBoard: ['everywhere', 'learn'],
} as const;

// stored the way the keyboard is, so that the server can put it on <html> before the first byte.
// `system` leaves the choice to the visitor's own setting, which the server cannot know, so the
// stylesheet decides it with a media query
export type Theme = typeof SETTING_VALUES.theme[number];

// set apart from the theme itself: which of the two is on is the system's business or the header's,
// and what each looks like is a choice made once, on /settings/appearance
export type LightPalette = typeof SETTING_VALUES.lightPalette[number];
export type DarkPalette = typeof SETTING_VALUES.darkPalette[number];

// every run is kept in wpm whatever this says
export type SpeedUnit = typeof SETTING_VALUES.speedUnit[number];

// how the typing line is drawn, and only the line: it is the one thing on the page the visitor
// reads for minutes at a time.
//
// `whitespace` says whether the marks show, and the mark is kept beside it rather than folded
// into a three-value setting, so that the toggle in the typing bar can put a chosen bar back
// rather than a default bullet
export interface LineSettings {
  // Inter, and Source Serif 4 beside Source Code Pro, which share a designer and a skeleton. the
  // stack behind each is in _tokens.scss
  font: typeof SETTING_VALUES.lineFont[number];
  size: typeof SETTING_VALUES.lineSize[number];
  weight: typeof SETTING_VALUES.lineWeight[number];
  whitespace: boolean;
  whitespaceMark: typeof SETTING_VALUES.lineWhitespaceMark[number];
  // the bigger the shape, the louder the current position reads
  caret: typeof SETTING_VALUES.lineCaret[number];
  // smooth is calmer; jumping keeps the beat of each keystroke
  caretMovement: typeof SETTING_VALUES.lineCaretMovement[number];
}

// how the on-screen keyboard is drawn. three of the four colour a key by the finger that reaches
// it: `wash` is a flat filled key (*Flat keys*), `classic` the moulded 3D cap (*Keycaps*), `plain`
// no key at all with the letter standing on its finger's rule (*Underlines*). `temperature` colours
// by hand instead: the left warm and the right cool, saturation falling off towards the pinky.
//
// the labels do not match the stored values on purpose: a rename here is a database migration, and
// a value already in every visitor's cookie
export interface KeypadSettings {
  design: typeof SETTING_VALUES.keypadDesign[number];
  labels: boolean;
  fingerColours: boolean;
  nextKey: boolean;
  // where the board is drawn at all. Learn always has it: a letter nobody has met yet
  // has to be shown somewhere
  board: typeof SETTING_VALUES.keypadBoard[number];
  // a sound on the keystrokes that land and one on those that miss, each with a switch of its own,
  // and one volume over the two
  sound: boolean;
  missSound: boolean;
  volume: number;
}

export interface UserState {
  id: string | null;
  email: string | null;
  name: string | null;
  bio: string | null;
  // an id from constants/avatars.ts, or null for the first letter of the name
  avatar: AvatarName | null;
  keyboard: KeyboardName;
  theme: Theme;
  lightPalette: LightPalette;
  darkPalette: DarkPalette;
  speedUnit: SpeedUnit;
  line: LineSettings;
  keypad: KeypadSettings;
  metronome: Metronome;
}

// no session token: better-auth keeps it in an httpOnly cookie, and whether a visitor is
// signed in is `user.id`. the anonymous token is not a credential: it identifies a
// spectator to the race socket
export interface FetchState {
  anonymousToken: string | null;
}

// the run in progress: which catalogue text is being typed, and that text split at the caret. it
// outlives nothing: where the caret got to stops mattering the moment the run ends
export interface PracticeState {
  id: number | null;
  typed: string;
  rest: string;
  // the finished passages, oldest first: the tiles read the last and its arrow the
  // rest (`trendOf`). a signed-in visitor's arrive with the page; an anonymous
  // one's start with the sitting
  history: RunMetrics[];
  // the one figure here that is about the sitting rather than about a single run
  passages: number;
}

// `progress` is the server's, and this is a copy the browser keeps up to date so that the page can
// move before the request lands. `tally` is what this one lesson has scored so far, which the
// server is sent at the end, so it is counted apart from the session statistic
export interface LearnState {
  progress: ProgressByLanguage;
  lesson: {
    // which decides whether it is recorded when it ends
    kind: LessonKind;
    // which kind's message the page says as it opens, picked when the lesson was built so that the
    // server's render and the browser's agree on it
    note: AnnouncedKind | null;
    typed: string;
    rest: string;
    // whether the character in hand has been missed already: the keystroke that finally lands it
    // times the recovery rather than the reach
    missed: boolean;
  };
  tally: LetterTally[];
  // as in practice. twenty runs would not fit in an anonymous visitor's cookie
  history: RunMetrics[];
  // the last finished lesson when its kind keeps it out of `history`, and null once a recorded one
  // finishes after it. not persisted
  offRecord: OffRecordRun | null;
  // how the exam that has just ended went, until the card that says so is put away
  exam: ExamResult | null;
  // how far along the tips are: the page takes it modulo however many there are. null until a
  // lesson is finished this sitting (`tipFor` in the learn slice). kept in an anonymous visitor's
  // cookie, and nowhere else
  tip: number | null;
}

export interface RaceState {
  // the id of the race being watched, if any
  active?: string | null;
  // the live socket.io client, and the one thing in the store that would not survive JSON: nothing
  // sets it outside the browser
  socket?: Socket;
}

export interface DefaultState {
  fetch: FetchState;
  user: UserState;
  practice: PracticeState;
  learn: LearnState;
  race: RaceState;
}

// what a store starts as before the anonymous cookie or the account's settings are merged over it.
// nothing here may be mutated: live state that aliased this object would carry one visitor's
// typing into the next request
export const defaults: DefaultState = {
  fetch: {
    anonymousToken: null,
  },
  user: {
    id: null,

    email: null,

    name: null,

    bio: null,

    avatar: null,

    keyboard: 'english',

    theme: 'system',

    lightPalette: 'default',

    darkPalette: 'default',

    speedUnit: 'locale',

    line: {
      font: 'sans',
      size: 'regular',
      weight: 400,
      whitespace: true,
      whitespaceMark: 'bullet',
      caret: 'line',
      caretMovement: 'jump',
    },

    keypad: {
      // the quietest of the three that colour by finger: it teaches the same map as the moulded cap
      // without drawing a second object under the line
      design: 'wash',
      labels: true,
      fingerColours: true,
      nextKey: true,
      board: 'everywhere',
      sound: false,
      missSound: false,
      volume: 50,
    },

    metronome: {
      on: false,
      interval: 1200,
      volume: 100,
    },
  },
  practice: {
    id: null,

    typed: '',

    rest: '',

    history: [],

    passages: 0,
  },
  learn: {
    // the first level of every course, with nothing typed yet. an account's own progress, or what
    // the browser kept, replaces it
    progress: {
      english: { level: 1, letters: [], finished: false },
      russian: { level: 1, letters: [], finished: false },
      german: { level: 1, letters: [], finished: false },
    },

    lesson: {
      kind: 'words',
      note: null,
      typed: '',
      rest: '',
      missed: false,
    },

    tally: [],

    history: [],

    offRecord: null,

    exam: null,

    tip: null,
  },
  race: {
    active: undefined,
  },
};
