import type { Socket } from 'socket.io-client';

import type { AvatarName } from './avatars';
import type { KeyboardName } from './languages/types';
import type { ExamResult, LetterTally, ProgressByLanguage } from './learn';
import type { AnnouncedKind, LessonKind, OffRecordRun } from './lessonKinds';
import type { RunMetrics } from './metrics';

// the five slices seeded from here. `main` is the sixth and is not in this file: nothing
// merges into it from outside, so the store is where it is described

// which mode a *saved session* was typed in, and nothing else — not a preference, which could
// only disagree with the url. it has to be recorded, because a session outlives its page and the
// statistic filter has no other way to know what it was.
//
// rename a mode everywhere at once, migration included: a mode meaning one thing in the database
// and another in the store is a trap nobody finds until a filter quietly matches nothing
export type UserMode = 'learn' | 'practice' | 'race';

// one entry per distinct character of a session. a count is absent rather than zero
// until a touch of that kind happens
export interface Press {
  character: string;
  hits?: number;
  typos?: number;
  // summed time-to-press, so the average is totalMs / (hits + typos)
  totalMs?: number;
  // keystrokes the clock could not speak for — the first of a run, and one after a pause past
  // MAX_PRESS_MS — counted above and charged nothing here. only the browser keeps it:
  // `sessionFrom` fills their time in and drops the count before the session is sent
  untimed?: number;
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
  // which catalogue text was typed, when the session was a Practice passage or a race
  textId?: number | null;
}

// milliseconds between beats, and the range the slider offers. it is written here rather than
// in the slider's props because three things need the same two numbers: the control, the
// controller that refuses a value outside them, and the column's own check constraint. 300 is
// about as fast as a beat is still a beat; 2000 is slow enough to walk a lesson to
export const METRONOME_MIN_MS = 300;

export const METRONOME_MAX_MS = 2000;

export const METRONOME_STEP_MS = 100;

// how loud a sound is, in per cent of the loudest it goes. there is no zero: silence is what the
// switch beside it is for, and a slider saying it too could only disagree
export const VOLUME_MIN = 10;

export const VOLUME_MAX = 100;

export const VOLUME_STEP = 10;

export interface Metronome {
  on: boolean;
  interval: number;
  volume: number;
}

// every value a settings field may hold, written down once as data rather than five times as a
// union. this is the same shape `LANGUAGE_NAMES` has in constants/languages/types, and for the
// same reason: a union is gone by run time, and two things need this list while the process is
// running — `PATCH /api/user`, which refuses anything outside it with a 400, and the check
// constraints in server/schema.mts, which are built from these lists rather than repeating
// them. the types below are derived, so a value added here is a value everywhere.
//
// a field whose values are a *drawing* decision belongs here. `keyboard` does not — its list is
// the layouts the app ships, which constants/languages already owns
export const SETTING_VALUES = {
  theme: ['system', 'light', 'dark'],
  // which colours each theme wears: ours, or a well-known editor theme. each name is a rule in
  // _tokens.scss, and constants/palettes.test.ts fails on a name here with no rule there, or the
  // other way round. a family keeps one name in both lists — catppuccin is latte in the one and
  // mocha in the other — and github is the only one besides ours that is in both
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

// which set of tokens the document is painted with. it is stored the same way the keyboard is,
// which is what lets the server put it on <html> before the first byte and never flash the
// wrong ground. `system` is the default and leaves the choice to the visitor's own setting:
// the server cannot know that one, so the stylesheet decides it with a media query rather
// than anything here — see _tokens.scss
export type Theme = typeof SETTING_VALUES.theme[number];

// the palette each theme is painted in, set apart from the theme itself: which of the two is on
// is the visitor's system's business or the header's, and what each looks like is a choice made
// once, on /settings/appearance. both go on <html> beside `data-theme`
export type LightPalette = typeof SETTING_VALUES.lightPalette[number];
export type DarkPalette = typeof SETTING_VALUES.darkPalette[number];

// what a speed is read out in. every run is kept in wpm whatever this says
export type SpeedUnit = typeof SETTING_VALUES.speedUnit[number];

// how the typing line is drawn. the interface stays on Inter whatever this says — the line is
// the one thing on the page the visitor reads for minutes at a time, and it is theirs to set.
//
// `whitespace` is what `hiddenChars` was, under a name that says which way round it goes: true
// shows the marks. the mark itself is kept beside it rather than folded into a three-value
// setting, so the toggle in the typing bar can put a chosen bar back rather than a default
// bullet
export interface LineSettings {
  // three reading modes, one family tree: Inter, and Source Serif 4 beside Source Code Pro,
  // which share a designer and a skeleton. the stack behind each and mono's own size
  // correction are in `_tokens.scss`; a value nothing recognises reads as `sans`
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

// how the on-screen keyboard is drawn, and what it is allowed to give away. three of the four
// colour a key by the finger that reaches it and differ only in the drawing — `wash` is a flat
// filled key (*Flat keys*, and the one a visitor starts on), `classic` the moulded 3D cap this
// app has always had (*Keycaps*), `plain` no key at all with the letter standing on its finger's
// rule (*Underlines*). `temperature` is the odd one and colours by hand instead: the left warm
// and the right cool, saturation falling off towards the pinky.
//
// the stored values keep their old names and the labels do not match them any more, which is on
// purpose — a rename here is a database migration and a value already in every visitor's cookie
export interface KeypadSettings {
  design: typeof SETTING_VALUES.keypadDesign[number];
  labels: boolean;
  fingerColours: boolean;
  nextKey: boolean;
  // where the board is drawn at all. Learn always has it: a letter nobody has met yet has to be
  // shown somewhere
  board: typeof SETTING_VALUES.keypadBoard[number];
  // a sound on the keystrokes that land and one on those that miss, each with a switch of its
  // own, and one volume over the two
  sound: boolean;
  missSound: boolean;
  volume: number;
}

export interface UserState {
  id: string | null;
  email: string | null;
  name: string | null;
  bio: string | null;
  // a picture from constants/avatars.ts, or null for the first letter of the name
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
// learn.lesson has carried `typed`/`rest` all along
export interface PracticeState {
  id: number | null;
  typed: string;
  rest: string;
  // every keystroke of the passage in progress, spaces and typos included, and when the first
  // of them landed — the same shape the learn mode's lesson keeps, for the same reason: the
  // session statistic spans the whole sitting and so cannot answer for one passage
  run: {
    startedAt: number | null;
    typed: number;
    mistakes: number;
  };
  // the finished passages, oldest first: the last is what the tiles read out and the rest are
  // what its arrow is read from (`trendOf`). a signed-in visitor's arrive with the page from
  // typing_sessions; an anonymous one's start with the sitting
  history: RunMetrics[];
  // how many passages this sitting has finished, which is the one figure here that is about
  // the sitting rather than about a single run
  passages: number;
}

// what the learn mode has to remember between lessons. `progress` is the visitor's level and
// letters in each language's course — the server owns it, and this is a copy that the browser
// keeps up to date so the bar can move before the request lands. `lesson` is what is being typed
// right now, and `tally` is what this one lesson has scored so far: it is the delta the server is
// sent at the end, which is why it is counted separately from the session statistic
export interface LearnState {
  progress: ProgressByLanguage;
  lesson: {
    // which of constants/lessonKinds.ts this one was dealt as, which decides whether it is
    // recorded when it ends
    kind: LessonKind;
    // which kind's message the page says as it opens, picked when the lesson was built so the
    // server's render and the browser's agree on it
    note: AnnouncedKind | null;
    typed: string;
    rest: string;
    // whether the character in hand has been missed already, which keeps the keystroke that
    // finally lands it from being timed as a reach: it times the recovery instead
    missed: boolean;
  };
  tally: LetterTally[];
  // every keystroke of the lesson in progress, spaces included, and when the first of them
  // landed. the session statistic cannot answer this: it spans the whole sitting on purpose,
  // because that is what one `typing_sessions` row is
  run: {
    startedAt: number | null;
    typed: number;
    mistakes: number;
  };
  // the finished lessons, oldest first: the last is what the tiles read out and the rest are
  // what its arrow is read from (`trendOf`). a signed-in visitor's arrive with the page from
  // typing_sessions; an anonymous one's start with the sitting, since twenty runs would not fit
  // in the cookie
  history: RunMetrics[];
  // the last finished lesson when its kind keeps it out of `history`, and null once a recorded
  // one finishes after it. not persisted: it is the reading of one lesson, nothing more
  offRecord: OffRecordRun | null;
  // how the exam that has just ended went, until the card that says so is put away
  exam: ExamResult | null;
  // how far along the learn mode's tips are, counted rather than kept in range: the page
  // takes it modulo however many there are. null until a lesson is finished this sitting — see
  // `tipFor` beside the learn actions. kept in an anonymous visitor's cookie, and nowhere else
  tip: number | null;
}

export interface RaceState {
  // the id of the race being watched, if any
  active?: string | null;
  // whether the race before this one stopped because they were away too long, which the page
  // says over the new one
  stopped: boolean;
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

// what a store starts as before anything is merged over it — the server renders from these,
// and `mergeState` lays the anonymous state cookie or the account's settings on top. nothing
// here is ever mutated: every slice clones its own branch, because live state that aliased this
// object would carry one visitor's typing into the next request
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
      // the flat key, which is the quietest of the three that colour by finger: it teaches the
      // same map as the moulded cap without drawing a second object under the line. the cap is
      // still there for anyone who wants it, one press away in the gear beside the board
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

    run: { startedAt: null, typed: 0, mistakes: 0 },

    history: [],

    passages: 0,
  },
  learn: {
    // the first level of every course, with nothing typed yet. a signed-in visitor's own
    // progress replaces it the moment /api/user answers; an anonymous one's comes out of the
    // tt_anonymous_state cookie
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

    run: {
      startedAt: null,
      typed: 0,
      mistakes: 0,
    },

    history: [],

    offRecord: null,

    exam: null,

    tip: null,
  },
  race: {
    active: undefined,
    stopped: false,
  },
};
