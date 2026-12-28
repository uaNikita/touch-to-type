import {
  index, layout, route, type RouteConfig, type RouteConfigEntry,
} from '@react-router/dev/routes';

import { DEFAULT_LOCALE, LOCALES, type Locale } from '../utils/locale';

// the whole url surface of the app, in one place.
//
// paths are absolute even inside a layout(): a layout adds a component around its children, not a
// path segment, so the tabs and the page they frame can nest without the url doing so.
//
// every file below is under routes/, whose directories are named after the urls they answer. the
// one name that is not a url segment is `layout.tsx`, a component around its children.
//
// every page is answered once per locale, out of the same files: english at the root of the site
// and every other locale under its own prefix, see utils/locale.ts for why the url carries it. a
// route's id defaults to its file, so the second copy of a page needs an id of its own
const pages = (locale: Locale): RouteConfigEntry[] => {
  const english = locale === DEFAULT_LOCALE;
  const at = (path: string) => (english ? path : `${locale}/${path}`);
  const id = (file: string) => `${locale}/${file.replace(/\.tsx?$/, '')}`;
  const page = (path: string, file: string) => (
    english ? route(at(path), file) : route(at(path), file, { id: id(file) })
  );
  const frame = (file: string, children: RouteConfigEntry[]) => (
    english ? layout(file, children) : layout(file, { id: id(file) }, children)
  );

  return [
    page('verify', 'routes/verify/index.tsx'),

    frame('routes/authorization/layout.tsx', [
      page('authorization', 'routes/authorization/index.ts'),
      page('authorization/sign-in', 'routes/authorization/sign-in/index.tsx'),
      page('authorization/sign-up', 'routes/authorization/sign-up/index.tsx'),
      page('authorization/sign-out', 'routes/authorization/sign-out/index.tsx'),
      page('authorization/restore-access', 'routes/authorization/restore-access/index.tsx'),
    ]),

    // everything below the header, which is every page but the two above
    frame('routes/layout.tsx', [
      // the home page *is* the learn mode: a directory here is named after the url it answers
      // rather than after the mode it draws
      english
        ? index('routes/home/index.tsx')
        : route(locale, 'routes/home/index.tsx', { id: id('routes/home/index.tsx') }),
      page('help', 'routes/help/index.tsx'),

      // how to practise, where /help is how the app works. its section ids are a contract with the
      // advice that links into it, so they live in constants/guide.ts
      page('guide', 'routes/guide/index.tsx'),

      // under the header like /help, and read the same way. it has to exist before
      // `allowIndexing` is turned on
      page('privacy', 'routes/privacy/index.tsx'),

      page('statistic', 'routes/statistic/index.tsx'),

      frame('routes/settings/layout.tsx', [
        page('settings', 'routes/settings/index.ts'),
        page('settings/keypad', 'routes/settings/keypad/index.tsx'),
        page('settings/text', 'routes/settings/text/index.tsx'),
        page('settings/appearance', 'routes/settings/appearance/index.tsx'),
        page('settings/courses', 'routes/settings/courses/index.tsx'),
        page('settings/account', 'routes/settings/account/index.tsx'),
      ]),

      // two addresses the settings used to have, redirecting to where each tab is now
      page('settings/profile', 'routes/settings/profile/index.ts'),
      page('options/*', 'routes/options/index.ts'),

      // the learn mode's own page is the index route above, and this is the url a visitor would
      // guess, redirecting there. no settings tabs: what a lesson contains follows from the level
      // and the letter scores, which are earned rather than chosen
      page('learn', 'routes/learn/index.ts'),

      // no settings tabs here either: the server picks the text. `practice/next` is a resource
      // route beside it, a loader and no component, because the end of a run is not a navigation
      // and the page fetches from it. it answers in no language, so it exists once
      page('practice', 'routes/practice/index.tsx'),
      ...(english ? [page('practice/next', 'routes/practice/next.ts')] : []),

      // the socket decides whether the mode is reachable at all, so it is a layout over the
      // one page that needs one.
      //
      // `race` is the whole mode and not a menu in front of it: opening it asks the server for a
      // room, and the same page then waits, runs and reports. a race has no url of its own: a
      // reload finds the visitor's race by asking the socket, and an id in the address would put
      // anybody holding the link into that race.
      //
      // no submenu: `race/laps` is reachable by url alone for now, which leaves one tab, and one
      // tab is a submenu saying nothing
      frame('routes/race/layout.tsx', [
        page('race', 'routes/race/index.tsx'),
      ]),

      // deliberately *outside* that layout, url notwithstanding: the layout is the socket, and laps
      // is rows out of postgres. under it the page would open a race connection to read its own
      // history, and be a spinner in the server markup for as long as the handshake took
      page('race/laps', 'routes/race/laps/index.tsx'),

      // every control the app draws, on one page. it answers only in development, and its loader
      // says 404 anywhere else, so it is in neither the sitemap nor the header
      page('kit', 'routes/kit/index.tsx'),

      // rendered in place rather than redirected to: a 301 onto an error page tells a crawler the
      // url permanently moved, and hides the typo from the visitor. /404 keeps its own url
      // because pages still link to it. a mistyped url under a locale's prefix is that locale's
      // 404, since `ru/*` outranks `*`
      page('404', 'routes/not-found/index.tsx'),
      route(at('*'), 'routes/not-found/index.tsx', {
        id: english ? 'not-found-splat' : `${locale}/not-found-splat`,
      }),
    ]),
  ];
};

export default [
  route('robots.txt', 'routes/robots-txt.ts'),
  route('sitemap.xml', 'routes/sitemap-xml.ts'),

  ...LOCALES.flatMap(locale => pages(locale)),
] satisfies RouteConfig;
