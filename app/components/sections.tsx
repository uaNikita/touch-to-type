import { ChartNoAxesColumn, Flag, GraduationCap, Keyboard, Settings } from 'lucide-react';

import type { ComponentType } from 'react';

export interface Section {
  to: string;
  label: string;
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
  { to: '/', label: 'Learn', Icon: GraduationCap },
  { to: '/practice', label: 'Practice', Icon: Keyboard },
  { to: '/race', label: 'Race', Icon: Flag },
  { to: '/statistic', label: 'Stats', Icon: ChartNoAxesColumn },
];

// not one of them: the options page is chrome, which is what a gear says and a labelled tab
// would not
export const options: Section = { to: '/options', label: 'Options', Icon: Settings };
