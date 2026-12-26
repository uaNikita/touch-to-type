import { ChartNoAxesColumn, Flag, GraduationCap, Keyboard, Settings } from 'lucide-react';

import type { ComponentType } from 'react';

// `name` is a key under `nav` in constants/i18n: the header reads it in the visitor's language
export interface Section {
  to: string;
  name: 'learn' | 'practice' | 'race' | 'stats' | 'settings';
  Icon: ComponentType;
}

// the sections the header offers, and the one place they are written down. Learn points at `/`:
// the mode is the home page, and /learn redirects to it
export const sections: Section[] = [
  { to: '/', name: 'learn', Icon: GraduationCap },
  { to: '/practice', name: 'practice', Icon: Keyboard },
  { to: '/race', name: 'race', Icon: Flag },
  { to: '/statistic', name: 'stats', Icon: ChartNoAxesColumn },
];

// not one of them: the settings are chrome, which is what a gear says and a labelled tab
// would not
export const settings: Section = { to: '/settings', name: 'settings', Icon: Settings };
