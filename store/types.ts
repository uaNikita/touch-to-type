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

// what mergeState takes: partial all the way down, but for an array, which replaces the old one
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends readonly unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

export interface SessionStatistic {
  presses: Press[];
  confusions: Confusion[];
  // unset until the first keystroke of the session
  start: number | undefined;
  // when the last keystroke landed, to time the next one against. the only field not saved
  lastAt: number | undefined;
}

// not in constants/defaultState, since nothing merges into it from outside
export interface MainState {
  keys: Key[];
  // the key ids currently lit on the keypad, and the subset of them lit as wrong
  pressedKeys: string[];
  pressedWrongKeys: string[];
  sessionStatistic: SessionStatistic;
  // the character the line is waiting for, and the ids it needs: two when it takes a shift
  charToType: string | null;
  idCharsToType: string[];
  // whether that character has just been missed, which the caret says until the right key lands
  missed: boolean;
  // what the toast says. a `join` is drawn beside it as keycaps, in place of the toast's own icon
  globalMessage: { text: string; join?: string } | false;
  // whether the typing surface is veiled. the keypad is its sibling, and draws the hands by this
  veiled: boolean;
}

// what GET /api/user answers with, a branch per slice, so setData hands each straight over.
//
// name every settings branch the payload carries: `setUserState` takes a deep partial, so one left
// out here still arrives, is stored and typechecks. the other side is controllers/api/user.mts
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
  // a letter nobody has typed yet has no entry
  learn: ProgressByLanguage;
  // each mode's last finished runs, oldest first, as counted: `metricsOf` works the figures out
  history: Record<'learn' | 'practice', Run[]>;
}

// a run that has just finished. `textId` names the catalogue row it was typed from
export interface SessionRun {
  mode: UserMode;
  textId?: number | null;
}

// the six slices, and all there is in the store: every one of them goes into the page
export type StoreData = DefaultState & { main: MainState };

// what the server hands the browser. the socket would not survive JSON, and is only set in there
export type PreloadedState = Omit<StoreData, 'race'> & { race: Omit<RaceState, 'socket'> };

export type AppStore = StoreApi<StoreData>;
