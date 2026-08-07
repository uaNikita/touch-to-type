import type { ReactNode } from 'react';

// the header's own icon set, inline rather than fontawesome. the design draws its chrome as
// 1.6px open strokes on currentColor, which is what lets one icon read in both themes and
// take the gold on hover without a second file; fontawesome's glyphs are solid fills and
// would sit in the row as a different weight of drawing altogether.
//
// they live here rather than one file each because none of them is used anywhere but the
// header, and a directory of six one-line components would say the opposite

interface IconProps {
  children: ReactNode;
  size?: number;
}

const Icon = ({ children, size = 17 }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);

// a mortarboard: the mode that teaches the alphabet a letter at a time
export const Learn = () => (
  <Icon>
    <path d="M22 10 12 5 2 10l10 5z" />
    <path d="M6 12.5V17c3.5 2.5 8.5 2.5 12 0v-4.5" />
  </Icon>
);

// a keyboard: the drill over real passages
export const Practice = () => (
  <Icon>
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
  </Icon>
);

// a chequered flag, for the mode that races the clock
export const Race = () => (
  <Icon>
    <path d="M5 15s1-1 4-1 5 2 8 2 4-1 4-1V4s-1 1-4 1-5-2-8-2-4 1-4 1z" />
    <path d="M5 22V4" />
  </Icon>
);

export const Stats = () => (
  <Icon>
    <path d="M3 3v18h18" />
    <path d="M18 17V9M13 17V6M8 17v-4" />
  </Icon>
);

export const Gear = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.2a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.4a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.2a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.2a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.4a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.2a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2Z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);

// what the toggle offers, not what is on: the moon is shown while the light theme is
export const Moon = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
  </Icon>
);

export const Sun = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Icon>
);
