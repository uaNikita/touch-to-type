import { ChartNoAxesColumn, Flag, GraduationCap, Keyboard, Settings } from 'lucide-react';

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
  { to: '/learn', label: 'Learn', Icon: GraduationCap },
  { to: '/practice', label: 'Practice', Icon: Keyboard },
  { to: '/game', label: 'Race', Icon: Flag },
  { to: '/statistic', label: 'Stats', Icon: ChartNoAxesColumn },
];

// not one of them: the options page is chrome, which is what a gear says and a labelled tab
// would not
export const options: Section = { to: '/options', label: 'Options', Icon: Settings };
