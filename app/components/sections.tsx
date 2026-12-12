import { ChartNoAxesColumn, Flag, GraduationCap, Keyboard, Settings } from 'lucide-react';

import type { ComponentType } from 'react';

// `name` is a key under `nav` in constants/i18n: the header reads it in the visitor's language
export interface Section {
  to: string;
  name: 'learn' | 'practice' | 'race' | 'stats' | 'options';
  Icon: ComponentType;
}

// the four the design offers, and the one place they are written down. the home page used to
// draw them as a grid too; it is the learn mode itself now, so the header is the only one left.
//
// Learn therefore points at `/` — the mode is the home page, and /learn redirects to it.
// `Race` was the flying-words game at /game, relabelled, while the socket.io multiplayer sat
// unoffered at its own url. The game is gone and the two are one section again: Race is the
// race, unfinished as it is
export const sections: Section[] = [
  { to: '/', name: 'learn', Icon: GraduationCap },
  { to: '/practice', name: 'practice', Icon: Keyboard },
  { to: '/race', name: 'race', Icon: Flag },
  { to: '/statistic', name: 'stats', Icon: ChartNoAxesColumn },
];

// not one of them: the options page is chrome, which is what a gear says and a labelled tab
// would not
export const options: Section = { to: '/options', name: 'options', Icon: Settings };
