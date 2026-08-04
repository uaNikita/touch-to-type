import type { StoreApi } from 'zustand/vanilla';
import type { Socket } from 'socket.io-client';

import type {
  DefaultState,
  FetchState,
  FingersOptions,
  FreeOptions,
  Metronome,
  Press,
  RaceState,
  Session,
  SyllableMode,
  SyllableState,
  TextState,
  UserMode,
  UserState,
} from 'constants/defaultState';
import type { Key } from 'constants/languages/types';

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
  // unset until the first keystroke of the session
  start: number | undefined;
}

// the one slice absent from constants/defaultState: nothing merges into it from outside,
// so the server renders from these values and the client picks them up out of
// PRELOADED_STATE
export interface MainState {
  keys: Key[];
  // the key ids currently lit on the keypad, and the subset of them lit as wrong
  pressedKeys: string[];
  pressedWrongKeys: string[];
  sessionStatistic: SessionStatistic;
  // the ids the next character needs — one, or two when it takes a shift
  idCharsToType: string[];
  globalMessage: string | false;
}

// ---------------------------------------------------------------- fetch

// the api's json body. typing it per endpoint is its own job, and there is nothing to
// derive it from while the server is still javascript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ResponseData = any;

export interface FetchResponse<T = ResponseData> {
  data: T;
  ok: boolean;
  status: number;
}

export interface RequestParams {
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
}

// what GET /api/user answers with, and what server/index.mts builds directly during ssr.
// one branch per store slice, so setData hands each straight to its own setter — the old
// /user answered a mongoose document with the modes nested a level shallower, and setData
// had to reshape it.
//
// `statistic` is deliberately absent. it used to be every session the visitor had ever typed
// with every keystroke of each, sent on every render; the statistic page asks /api/statistic
// for the two aggregated row sets it draws instead
export interface UserResponse {
  user: {
    id: string;
    email: string;
    name?: string;
    bio?: string | null;
    keyboard: string;
    mode: UserMode;
    metronome: Metronome;
  };
  text: TextState;
  syllable: {
    mode: SyllableMode;
    fingers: FingersOptions;
    free: FreeOptions;
  };
}

// the two row sets blocks/StatisticPage draws, summed and filtered by the server
export interface StatisticResponse {
  sessions: {
    startedAt: string;
    endedAt: string;
    hits: number;
    typos: number;
  }[];
  characters: {
    character: string;
    hits: number;
    typos: number;
  }[];
}

// ---------------------------------------------------------------- syllable

// the free keyboard reports one key at a time, so `letters` arrives as an instruction
// rather than a value — the whole set only on `set`
export type LettersInstruction
  = | ['set', string[]]
    | ['add', string]
    | ['remove', string];

export interface FreeOptionsUpdate {
  maxLettersInWord?: number;
  letters?: LettersInstruction;
}

// the api keeps a mode's options directly under its name while the store nests them one
// deeper. which options are legal depends on the mode, which is what the union says
export type SyllableOptionsUpdate
  = | { mode: 'fingers'; options: Partial<FingersOptions> }
    | { mode: 'free'; options: FreeOptionsUpdate };

export interface SyllableSettingsUpdate extends DeepPartial<Omit<SyllableState, 'fingers' | 'free'>> {
  fingers?: { options: Partial<FingersOptions> };
  free?: { options: FreeOptionsUpdate };
}

// ---------------------------------------------------------------- text

export interface TextUpdate {
  text: string;
  select?: boolean;
}

// ---------------------------------------------------------------- actions

export interface MainActions {
  clearMainState: () => void;
  setKeys: (keys: Key[]) => void;
  pressKeys: (ids: string[]) => void;
  unPressKeys: (ids: string[]) => void;
  pressWrongKeys: (ids: string[]) => void;
  unPressWrongKeys: (ids: string[]) => void;
  setStartTypingTime: (time: number) => void;
  setIdsCharToType: (ids: string[]) => void;
  addTouch: (hit: boolean, character: string) => void;
  zeroingStatic: () => void;
  setGlobalMessage: (message: string | false) => void;
  getKeysFromKeyboard: () => void;
  // the fork between the two ways state is persisted, and it always answers a promise
  processAction: (
    saveToClient: () => void,
    saveToServer: () => Promise<unknown> | undefined,
  ) => Promise<unknown>;
  setCharToType: (character: string | null | undefined) => void;
  typeChar: (character: string, wrong?: boolean) => void;
  init: () => void;
  setData: (data: UserResponse) => void;
  // the browser's own hydration after signing in. the server builds the same payload without
  // a request, so this no longer needs to be handed the express response to write cookies on
  getData: () => Promise<FetchResponse>;
}

export interface UserActions {
  clearUserState: () => void;
  setUserState: (data: DeepPartial<UserState>) => void;
  setHiddenChars: (value: boolean) => void;
  addStatistic: (statistic: Session) => void;
  processSetUserSettings: (settings: DeepPartial<UserState>) => Promise<unknown>;
  processAddStatistic: () => Promise<unknown>;
}

export interface FetchActions {
  setFetchState: (state: Partial<FetchState>) => void;
  clearFetchState: () => void;
  clearAppData: () => void;
  // sends the session cookie and clears everything on a 401, so prefer it over reaching for
  // fetch directly. there is nothing to retry any more: better-auth renews its own session,
  // where the old pair needed a round trip through /auth/tokens first
  fetchJSON: <T = ResponseData>(
    url: string,
    params?: RequestParams,
  ) => Promise<FetchResponse<T>>;
  logOut: () => Promise<void>;
}

export interface TextActions {
  clearTextState: () => void;
  setTextState: (data: DeepPartial<TextState>) => void;
  addText: (last: string) => void;
  removeText: (id: number) => void;
  updateText: (id: number, last: string) => void;
  selectText: (id: number | null) => void;
  refreshText: (id: number) => void;
  typeEntitie: (id: number) => void;
  processAddText: (update: TextUpdate) => Promise<unknown>;
  processRemoveText: (id: number) => Promise<unknown>;
  processUpdateText: (id: number, update: TextUpdate) => Promise<unknown>;
  processSelectText: (id: number | string) => Promise<unknown>;
  processRefreshText: (id: number) => Promise<unknown>;
  processTypeEntitiy: (id: number) => Promise<unknown>;
  updateTextCharToType: () => void;
  typeTextMode: (character: string) => void;
}

export interface SyllableActions {
  clearSyllableState: () => void;
  setSyllableState: (data: DeepPartial<SyllableState>) => void;
  setSyllableMode: (mode: SyllableMode) => void;
  setCurrentLesson: (lesson: string) => void;
  setFingersExample: (example: string) => void;
  setFreeExample: (example: string) => void;
  updateFingersOptions: (options: Partial<FingersOptions>) => void;
  updateFreeOptions: (options: FreeOptionsUpdate) => void;
  typeOnLesson: () => void;
  processSetSyllableSettings: (settings: SyllableSettingsUpdate) => Promise<unknown>;
  processSetSyllableOptions: (update: SyllableOptionsUpdate) => Promise<unknown>;
  setCurrentLessonFromCurrentMode: () => void;
  generateAndSetLessonForMode: (mode: SyllableMode) => void;
  updateSyllableCharToType: () => void;
  typeSyllableMode: (character: string) => void;
  initLessons: () => void;
}

export interface RaceActions {
  clearRaceState: () => void;
  setRace: (id: string | null) => void;
  setSocket: (socket: Socket) => void;
}

// ---------------------------------------------------------------- the store

// the six data slices. only these are serialized into the page
export type StoreData = DefaultState & { main: MainState };

// what the server hands the browser. the socket is a live socket.io client and the one thing in
// the store that would not survive JSON — nothing sets it outside the browser, and leaving it out
// of this type is what says so where the root loader's data is typed
export type PreloadedState = Omit<StoreData, 'race'> & { race: Omit<RaceState, 'socket'> };

export type StoreActions
  = & MainActions
    & UserActions
    & FetchActions
    & TextActions
    & SyllableActions
    & RaceActions;

// a slice's data lives under its own key and its actions sit flat beside it, which is
// what lets any action reach any other through get(). it also means an action name has
// to be unique across all six: a later slice would silently overwrite an earlier one's
export type Store = StoreData & StoreActions;

// what a slice factory is handed. `patch` merges into that one slice and takes either an
// object or a function of it; `reset` replaces it; `get` reaches the whole store
export interface SliceApi<K extends keyof StoreData> {
  patch: (
    value: Partial<StoreData[K]> | ((slice: StoreData[K]) => Partial<StoreData[K]>),
  ) => void;
  reset: (value: StoreData[K]) => void;
  get: () => Store;
}

// a factory returns its own data under its own key plus its actions, flat beside it
export type Slice<K extends keyof StoreData, A> = Pick<StoreData, K> & A;

// zustand's store with the action bag bolted on. no action is ever replaced, so the bag
// is built once and keeps its identity for the store's whole life
export interface AppStore extends StoreApi<Store> {
  actions: StoreActions;
}

export type { RaceState };
