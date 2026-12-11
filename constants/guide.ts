// the sections of /guide, in the order the page sets them. here rather than in the route module
// because the advice in constants/tips.ts links into them too, and a component may not import a
// route: the ids are a contract with both, and the type below is what makes a link to a section
// that does not exist a compile error rather than a visitor landing at the top of the page
export const GUIDE_SECTIONS = [
  { id: 'top', label: 'How to learn' },
  { id: 'looking', label: 'Where to look' },
  { id: 'hands', label: 'Trust your hands' },
  { id: 'fingers', label: 'One finger, every time' },
  { id: 'words', label: 'Words, not drills' },
  { id: 'pace', label: 'Speed and accuracy' },
  { id: 'goals', label: 'Just past your best' },
  { id: 'sessions', label: 'Short and often' },
  { id: 'rest', label: 'Rest and tiredness' },
  { id: 'body', label: 'Your hands and wrists' },
  { id: 'plateaus', label: 'When it stops moving' },
  { id: 'keeping', label: 'Keeping it' },
  { id: 'sources', label: 'Sources' },
] as const;

export type GuideSection = typeof GUIDE_SECTIONS[number]['id'];

export const guideHref = (section: GuideSection) => `/guide#${section}`;
