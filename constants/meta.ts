import type { MetaDescriptor } from 'react-router';

const site = 'Touch to type';

export interface PageCopy {
  title: string;
  description: string;
}

// what each section says about itself. this was a table keyed by pathname, matched by longest
// prefix, which had to list every route the app served; the routes name their own entry now, so
// the only thing left here is the copy — and react-router hands an ancestor's meta to a child
// that exports none, which is what the prefix matching was for
export const copy = {
  home: {
    title: `${site} — free touch-typing tutor`,
    description: 'Learn the keyboard by touch: the alphabet a letter at a time, real '
      + 'passages, a word game and multiplayer races. English and Russian layouts.',
  },

  help: {
    title: `Help — ${site}`,
    description: 'How the tutor works — the four modes, the on-screen keyboard, the '
      + 'metronome, and what the statistics measure.',
  },

  authorization: {
    title: `Authorization — ${site}`,
    description: 'Sign in or create an account to keep your progress, settings and typing '
      + 'statistics across devices.',
  },

  signIn: {
    title: `Log in — ${site}`,
    description: 'Log in to keep your typing progress, settings and statistics across '
      + 'devices.',
  },

  signUp: {
    title: `Sign up — ${site}`,
    description: 'Create an account to keep your typing progress and statistics instead of '
      + 'leaving them in this browser.',
  },

  restoreAccess: {
    title: `Restore access — ${site}`,
    description: 'Forgotten your password? Enter the address you registered with and a '
      + 'new one will be sent to it.',
  },

  learn: {
    title: `Learn the keyboard — ${site}`,
    description: 'Learn the alphabet one letter at a time. Each level adds a letter, and '
      + 'every lesson is built out of the ones you are weakest on.',
  },

  practice: {
    title: `Practice — ${site}`,
    description: 'Real passages, one after another, drawn from quotes, motivational writing '
      + 'and plain word drills. Finish one and the next arrives on its own.',
  },

  game: {
    title: `Flying words — ${site}`,
    description: 'Type the words before they cross the screen — a faster way to drill what '
      + 'your fingers already know.',
  },

  race: {
    title: `Race — ${site}`,
    description: 'Race other typists in real time and see who finishes the text first.',
  },

  options: {
    title: `Options — ${site}`,
    description: 'Choose the keyboard layout: English, Russian, or the Russian typewriter '
      + 'layout.',
  },

  statistic: {
    title: `Statistic — ${site}`,
    description: 'Your speed, accuracy and session history, charted per character and per '
      + 'session.',
  },

  settings: {
    title: `Settings — ${site}`,
    description: 'Your profile, your password, and everything else attached to the '
      + 'account.',
  },

  verify: {
    title: `Email verification — ${site}`,
    description: 'Confirm your email address to activate the account and keep your typing '
      + 'progress across devices.',
  },

  notFound: {
    title: `Page not found — ${site}`,
    description: 'The address is mistyped, or such a page no longer exists. Head back to '
      + 'the tutor and carry on typing.',
  },
} satisfies Record<string, PageCopy>;

// react-router hands `meta` the deepest match that exports one, and does not merge an ancestor's
// tags into it — so everything every page needs is built here rather than once in root.tsx
// the generated MetaArgs of every route, widened to the two fields this reads. its `matches` is
// a tuple whose tail is optional — a route deeper than the one being described may not be there
interface MetaContext {
  location: { pathname: string };
  matches: readonly ({ loaderData?: unknown } | undefined)[];
}

export const pageMeta = (
  { location, matches }: MetaContext,
  { title, description }: PageCopy,
): MetaDescriptor[] => {
  // the public origin is a deployment fact, so it comes down from the root loader rather than
  // being built into the bundle. it is empty when PUBLIC_URL is unset in production, and then
  // canonical and og:url are left out rather than emitted with an undefined origin
  const { publicUrl } = (matches[0]?.loaderData ?? {}) as { publicUrl?: string };
  const href = publicUrl && publicUrl + location.pathname;

  return [
    { title },
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:site_name', content: site },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    ...(href
      ? [
        { tagName: 'link' as const, rel: 'canonical', href },
        { property: 'og:url', content: href },
      ]
      : []),
  ];
};
