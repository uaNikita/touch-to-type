import type { StoreApi } from 'zustand/vanilla';

import type {
  Confusion,
  DarkPalette,
  DefaultState,
  KeypadSettings,
  LightPalette,
  LineSettings,
  Metronome,
  Press,
  RaceState,
  SpeedUnit,
  Theme,
  UserMode,
} from 'constants/defaultState';
import type { AvatarName } from 'constants/avatars';
import type { ProgressByLanguage } from 'constants/learn';
import type { Run } from 'constants/metrics';
import type { Key, KeyboardName } from 'constants/languages/types';

// mergeState is a deep merge, so anything handed to a set<Slice>State is partial all the
// way down. an array is left whole rather than made partial, which is the other half of
// that contract: an array in the source replaces the one it lands on
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends readonly unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

// ---------------------------------------------------------------- main

export interface SessionStatistic {
  presses: Press[];
  confusions: Confusion[];
  // unset until the first keystroke of the session
  start: number | undefined;
  // when the last keystroke landed, so the next one has something to be timed against. the
  // only field here that is not saved: it exists to turn a stream of keystrokes into a
  // per-character time and means nothing once the run is over
  lastAt: number | undefined;
}

// the one slice absent from constants/defaultState: nothing merges into it from outside, so
// the server renders from these values and they reach the browser as the root loader's data
export interface MainState {
  keys: Key[];
  // the key ids currently lit on the keypad, and the subset of them lit as wrong
  pressedKeys: string[];
  pressedWrongKeys: string[];
  sessionStatistic: SessionStatistic;
  // the character the line is waiting for, and the ids it needs — one, or two when it takes a
  // shift. the keypad lights the ids, and reads the character to know whether to wait first
  charToType: string | null;
  idCharsToType: string[];
  // whether that character has just been missed, which the caret says until the right key lands
  missed: boolean;
  // what the toast says. a `join` is drawn beside it as keycaps, in place of the toast's own icon
  globalMessage: { text: string; join?: string } | false;
  // whether the typing surface is veiled. the surface knows and the keypad draws from it — the
  // hands on the home row — and the two are siblings, so this is the way across
  veiled: boolean;
}

// ---------------------------------------------------------------- fetch

// what GET /api/user answers with, and what server/hydrateStore.mts builds directly during ssr.
// one branch per store slice, so setData hands each straight to its own setter.
//
// **every settings branch the payload carries is named here.** `setUserState` takes a deep
// partial, so a field left out of this type is one that arrives, is stored and typechecks —
// which is how `theme`, `line` and `keypad` were absent from it for as long as they were.
// server/controllers/api/user.mts is the other side and the two have to say the same thing.
//
// `statistic` is deliberately absent: the statistic page's own loader reads the aggregated rows
export interface UserResponse {
  user: {
    id: string;
    email: string;
    name?: string;
    bio?: string | null;
    avatar?: AvatarName | null;
    keyboard: KeyboardName;
    theme: Theme;
    lightPalette: LightPalette;
    darkPalette: DarkPalette;
    speedUnit: SpeedUnit;
    line: LineSettings;
    keypad: KeypadSettings;
    metronome: Metronome;
  };
  // the learn mode's progress in every course, which the server owns: the level each has reached
  // and a score per letter it has seen. a letter nobody has typed yet has no row and no entry here
  learn: ProgressByLanguage;
  // each mode's last finished runs, oldest first, as counted rather than as worked out: the
  // arithmetic is `metricsOf`'s, and it runs where the figures are drawn
  history: Record<'learn' | 'practice', Run[]>;
}

// ---------------------------------------------------------------- statistic

// what a mode says about the run it has just finished. the mode is passed rather than read off
// `user.mode`, which only the Start buttons write and no navigation updates — a session filed
// under the wrong mode is invisible on the statistic page's mode filter and impossible to spot
// afterwards. `textId` names the catalogue row a text-mode run was typed from
export interface SessionRun {
  mode: UserMode;
  textId?: number | null;
}

// ---------------------------------------------------------------- the store

// the six slices, and all there is in the store: every one of them goes into the page
export type StoreData = DefaultState & { main: MainState };

// what the server hands the browser. the socket is a live socket.io client and the one thing in
// the store that would not survive JSON — nothing sets it outside the browser, and leaving it out
// of this type is what says so where the root loader's data is typed
export type PreloadedState = Omit<StoreData, 'race'> & { race: Omit<RaceState, 'socket'> };

export type AppStore = StoreApi<StoreData>;
