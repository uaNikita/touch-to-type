import { Gear, Learn, Practice, Race, Stats } from './Header/icons';

import type { ComponentType } from 'react';

export interface Section {
  to: string;
  label: string;
  Icon: ComponentType;
}

// the four the design offers, and the one place they are written down — the header draws them
// as a row and the home page as a grid, and neither is allowed to know a fifth.
//
// `Race` is the flying words at /game. the socket.io multiplayer keeps its own url and is
// deliberately not offered anywhere while it is unfinished
export const sections: Section[] = [
  { to: '/learn', label: 'Learn', Icon: Learn },
  { to: '/practice', label: 'Practice', Icon: Practice },
  { to: '/game', label: 'Race', Icon: Race },
  { to: '/statistic', label: 'Stats', Icon: Stats },
];

// not one of them: the options page is chrome, which is what a gear says and a labelled tab
// would not
export const options: Section = { to: '/options', label: 'Options', Icon: Gear };
