export interface RouteMeta {
  path: string;
  // only `/`, which would otherwise prefix-match every route there is
  exact?: boolean;
  title: string;
  description: string;
}

const site = 'Touch to type';

// every route the app serves is listed here, and the longest matching prefix wins —
// /authorization/sign-up beats /authorization. a path that matches nothing is a 404
// by construction, because Modes renders NotFound for everything it does not know
const routes: RouteMeta[] = [
  {
    path: '/',
    exact: true,
    title: `${site} — free touch-typing tutor`,
    description: 'Learn the keyboard by touch: generated syllable drills, your own texts, '
      + 'a word game and multiplayer races. English and Russian layouts.',
  },
  {
    path: '/help',
    title: `Help — ${site}`,
    description: 'How the tutor works — the four modes, the on-screen keyboard, the '
      + 'metronome, and what the statistics measure.',
  },
  {
    path: '/authorization',
    title: `Authorization — ${site}`,
    description: 'Sign in or create an account to keep your progress, settings and typing '
      + 'statistics across devices.',
  },
  {
    path: '/authorization/sign-in',
    title: `Log in — ${site}`,
    description: 'Log in to keep your typing progress, settings and statistics across '
      + 'devices.',
  },
  {
    path: '/authorization/sign-up',
    title: `Sign up — ${site}`,
    description: 'Create an account to keep your typing progress and statistics instead of '
      + 'leaving them in this browser.',
  },
  {
    path: '/authorization/restore-access',
    title: `Restore access — ${site}`,
    description: 'Forgotten your password? Enter the address you registered with and a '
      + 'new one will be sent to it.',
  },
  {
    path: '/syllable',
    title: `Syllable drills — ${site}`,
    description: 'Lessons built from real syllable frequencies. Train finger by finger, or '
      + 'pick the set of letters yourself.',
  },
  {
    path: '/text',
    title: `Your own texts — ${site}`,
    description: 'Practise on any text you paste in. The tutor remembers where you stopped '
      + 'in each one.',
  },
  {
    path: '/game',
    title: `Flying words — ${site}`,
    description: 'Type the words before they cross the screen — a faster way to drill what '
      + 'your fingers already know.',
  },
  {
    path: '/race',
    title: `Race — ${site}`,
    description: 'Race other typists in real time and see who finishes the text first.',
  },
  {
    path: '/options',
    title: `Options — ${site}`,
    description: 'Choose the keyboard layout: English, Russian, or the Russian typewriter '
      + 'layout.',
  },
  {
    path: '/statistic',
    title: `Statistic — ${site}`,
    description: 'Your speed, accuracy and session history, charted per character and per '
      + 'session.',
  },
  {
    path: '/settings',
    title: `Settings — ${site}`,
    description: 'Your profile, your password, and everything else attached to the '
      + 'account.',
  },
  {
    path: '/verify',
    title: `Email verification — ${site}`,
    description: 'Confirm your email address to activate the account and keep your typing '
      + 'progress across devices.',
  },
  {
    path: '/404',
    title: `Page not found — ${site}`,
    description: 'The address is mistyped, or such a page no longer exists. Head back to '
      + 'the tutor and carry on typing.',
  },
];

const notFound = routes[routes.length - 1];

const matches = (pathname: string, route: RouteMeta): boolean => {
  if (route.exact) {
    return pathname === route.path;
  }

  return pathname === route.path || pathname.startsWith(`${route.path}/`);
};

export const getMeta = (pathname: string): RouteMeta => {
  const matched = routes.filter(route => matches(pathname, route));

  if (!matched.length) {
    return notFound;
  }

  return matched.reduce((best, route) => (route.path.length > best.path.length ? route : best));
};

export default routes;
