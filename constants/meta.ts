import type { MetaDescriptor } from 'react-router';

// the app's name, and the only place it is written down for anything the browser draws — the
// titles below, and the wordmark in components/Logo. it was spelled three ways at once
// (`touchtotype` in the logo, `Touch to type` here, `touch-to-type` in package.json), which is
// what one name in one place is for. two copies are left and neither can reach this: the mail
// chrome, whose templates are handed it as data by server/email-templates/index.mts, and the
// `from` name in server/config/default.cjs, which the `config` package require()s as CommonJS
export const site = 'Touch to Type';

export interface PageCopy {
  title: string;
  description: string;
}

// what each section says about itself. this was a table keyed by pathname, matched by longest
// prefix, which had to list every route the app served; the routes name their own entry now, so
// the only thing left here is the copy — and react-router hands an ancestor's meta to a child
// that exports none, which is what the prefix matching was for
export const copy = {
  // the home page is the learn mode, so this describes the drill — but it keeps the site's own
  // title, because it is still the title of the address the whole site is reached at
  home: {
    title: `${site} — free touch-typing tutor`,
    description: 'Learn the keyboard by touch, one letter at a time. Each level adds a '
      + 'letter, and every lesson is built out of the ones you are weakest on.',
  },

  help: {
    title: `Help — ${site}`,
    description: 'How the tutor works — what each of the three modes drills, how a level is '
      + 'earned, what you can change while you type, and what the statistics measure.',
  },

  guide: {
    title: `How to learn to type — ${site}`,
    description: 'What decades of research say about learning to touch type: when to look '
      + 'down, how long to practise, why breaks help, and what to do when your speed stops.',
  },

  privacy: {
    title: `Privacy — ${site}`,
    description: 'What this app keeps about you — an address if you make an account, and a '
      + 'record of which keys you miss. No analytics, no advertising, no tracking.',
  },

  authorization: {
    title: `Authorization — ${site}`,
    description: 'Sign in or create an account to keep your progress, settings and typing '
      + 'statistics across devices.',
  },

  signIn: {
    title: `Sign in — ${site}`,
    description: 'Sign in to keep your typing progress, settings and statistics across '
      + 'devices.',
  },

  signUp: {
    title: `Create an account — ${site}`,
    description: 'Create an account to keep your typing progress and statistics instead of '
      + 'leaving them in this browser.',
  },

  restoreAccess: {
    title: `Reset your password — ${site}`,
    description: 'Forgotten your password? Enter the address you signed up with and a link '
      + 'to set a new one will be sent to it.',
  },

  practice: {
    title: `Practice — ${site}`,
    description: 'Real passages, one after another — quotes, things worth knowing, and lines '
      + 'written for this app. Finish one and the next arrives on its own.',
  },

  race: {
    title: `Race — ${site}`,
    description: 'Race other typists in real time and see who finishes the text first.',
  },

  laps: {
    title: `Your races — ${site}`,
    description: 'Every race you have run: where you came in, how long it took, and which '
      + 'animal you were.',
  },

  options: {
    title: `Options — ${site}`,
    description: 'The keyboard layout and how much the board on screen gives away, plus how '
      + 'the typing line is drawn.',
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

  // the page a password-reset link lands on, and only that: better-auth confirms an address on
  // an endpoint of its own and redirects, so nothing verifies an email here any more
  verify: {
    title: `Choose a new password — ${site}`,
    description: 'Set a new password for your account from the link that was emailed to you.',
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
  // canonical and og:url are left out rather than emitted with an undefined origin.
  //
  // og:image has to be absolute as well, so it rides on the same condition — and the large
  // card with it, since without a picture `summary_large_image` draws an empty frame. the
  // picture is public/og.png, one for every page; scripts/og-image.html is what it is drawn from
  const { publicUrl } = (matches[0]?.loaderData ?? {}) as { publicUrl?: string };

  return [
    { title },
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:site_name', content: site },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: publicUrl ? 'summary_large_image' : 'summary' },
    ...(publicUrl
      ? [
        { tagName: 'link' as const, rel: 'canonical', href: publicUrl + location.pathname },
        { property: 'og:url', content: publicUrl + location.pathname },
        { property: 'og:image', content: `${publicUrl}/og.png` },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: `${site} — learn the keyboard by touch` },
      ]
      : []),
  ];
};
