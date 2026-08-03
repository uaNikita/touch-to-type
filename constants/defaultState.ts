import type { Socket } from 'socket.io-client';

// the five slices seeded from here. `main` is the sixth and is not in this file: nothing
// merges into it from outside, so the store is where it is described

// which mode the visitor was last in. written only by the Start buttons, never on
// navigation — see the note in CLAUDE.md before reaching for it to drive anything
export type UserMode = 'syllable' | 'text' | 'game';

// one entry per distinct character of a session. a count is absent rather than zero
// until a touch of that kind happens
export interface Press {
  character: string;
  hits?: number;
  typos?: number;
}

export interface Session {
  mode: UserMode;
  keyboard: string;
  start: number;
  end: number;
  presses: Press[];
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
  mode: UserMode;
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

export interface TextEntity {
  id: number;
  // the text is split at the caret: what has been typed, and what is left
  typed: string;
  last: string;
}

export interface TextState {
  selectedId: number | null;
  entities: TextEntity[] | null;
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
  text: TextState;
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

    // text, syllable
    mode: 'syllable',

    hiddenChars: true,

    metronome: {
      on: false,
      interval: 1200,
    },

    statistic: null,
  },
  text: {
    selectedId: null,

    entities: null,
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
// `tt_ls` cookie says the browser has none of its own
export const defaultsWhichCanBeOverwrittenByLS: {
  user: Pick<UserState, 'statistic'>;
  text: Pick<TextState, 'entities'>;
} = {
  user: {
    statistic: [],
  },
  text: {
    entities: [
      {
        id: 0,
        typed: '',
        last: 'Test text',
      },
      {
        id: 1,
        typed: '',
        last: 'Dolphins are a widely distributed and diverse group of aquatic mammals. They are an informal grouping within the order Cetacea, excluding whales and porpoises, so to zoologists the grouping is paraphyletic. The dolphins comprise the extant families Delphinidae (the oceanic dolphins), Platanistidae (the Indian river dolphins), Iniidae (the new world river dolphins), and Pontoporiidae (the brackish dolphins), and the extinct Lipotidae (baiji or Chinese river dolphin). There are 40 extant species of dolphins. Dolphins, alongside other cetaceans, belong to the clade Cetartiodactyla with even-toed ungulates. Cetaceans\' closest living relatives are the hippopotamuses, having diverged about 40 million years ago. Dolphins range in size from the 1.7 m (5.6 ft) long and 50 kg (110 lb) Maui\'s dolphin to the 9.5 m (31 ft) and 10 t (11 short tons) killer whale. Several species exhibit sexual dimorphism, in that the males are larger than females. They have streamlined bodies and two limbs that are modified into flippers. Though not quite as flexible as seals, some dolphins can travel at 55.5 km/h (34.5 mph). Dolphins use their conical shaped teeth to capture fast moving prey. They have well-developed hearing which is adapted for both air and water and is so well developed that some can survive even if they are blind. Some species are well adapted for diving to great depths. They have a layer of fat, or blubber, under the skin to keep warm in the cold water. Although dolphins are widespread, most species prefer the warmer waters of the tropic zones, but some, like the right whale dolphin, prefer colder climates. Dolphins feed largely on fish and squid, but a few, like the killer whale, feed on large mammals, like seals. Male dolphins typically mate with multiple females every year, but females only mate every two to three years. Calves are typically born in the spring and summer months and females bear all the responsibility for raising them. Mothers of some species fast and nurse their young for a relatively long period of time. Dolphins produce a variety of vocalizations, usually in the form of clicks and whistles.  Dolphins are sometimes hunted in places like Japan, in an activity known as dolphin drive hunting. Besides drive hunting, they also face threats from bycatch, habitat loss, and marine pollution. Dolphins have been depicted in various cultures worldwide. Dolphins occasionally feature in literature and film, as in the film series Free Willy. Dolphins are sometimes kept in captivity and trained to perform tricks. The most common dolphin species kept is the bottlenose dolphin, while there are around 60 captive killer whales.',
      },
    ],
  },
};
