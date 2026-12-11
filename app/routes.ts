import {
  index, layout, route, type RouteConfig,
} from '@react-router/dev/routes';

// the whole url surface of the app, in one place. it used to be thirteen nested <Routes>
// blocks spread through blocks/, which is why a 404 needed a channel back out to express and
// a param could not share a segment with static text — neither is true of a flat tree.
//
// paths are absolute even inside a layout(): a layout adds a component around its children,
// not a path segment, so the tabs and the page they frame can nest without the url doing so.
//
// every file below is under routes/, whose directories are named after the urls they answer —
// so this table and the tree beside it say the same thing twice on purpose. the one name that is
// not a url segment is `layout.tsx`, a component around its children: a section's submenu and
// the pages it frames. race had a second one, `tabs.tsx`, only because its own layout was
// spoken for by the socket — and it went with the submenu it drew.
export default [
  route('robots.txt', 'routes/robots-txt.ts'),
  route('sitemap.xml', 'routes/sitemap-xml.ts'),

  route('verify', 'routes/verify/index.tsx'),

  layout('routes/authorization/layout.tsx', [
    route('authorization', 'routes/authorization/index.ts'),
    route('authorization/sign-in', 'routes/authorization/sign-in/index.tsx'),
    route('authorization/sign-up', 'routes/authorization/sign-up/index.tsx'),
    route('authorization/sign-out', 'routes/authorization/sign-out/index.tsx'),
    route('authorization/restore-access', 'routes/authorization/restore-access/index.tsx'),
  ]),

  // everything below the header, which is every page but the two above
  layout('routes/layout.tsx', [
    // the home page *is* the learn mode — routes/home/ is where it lives, since a directory
    // here is named after the url it answers rather than after the mode it draws
    index('routes/home/index.tsx'),
    route('help', 'routes/help/index.tsx'),

    // how to practise, where /help is how the app works. its section ids are a contract with
    // the advice that links into it, which is why they live in constants/guide.ts
    route('guide', 'routes/guide/index.tsx'),

    // under the header like /help, and read the same way. it is one of the two pages that has
    // to exist before `allowIndexing` is turned on — see the known issues in CLAUDE.md
    route('privacy', 'routes/privacy/index.tsx'),

    route('statistic', 'routes/statistic/index.tsx'),

    layout('routes/options/layout.tsx', [
      route('options', 'routes/options/index.ts'),
      route('options/keypad', 'routes/options/keypad/index.tsx'),
      route('options/text', 'routes/options/text/index.tsx'),
    ]),

    // the redirect sits inside the layout so that the guard on it runs first: a visitor without
    // a session is sent to sign-in rather than bounced through /settings/profile on the way
    layout('routes/settings/layout.tsx', [
      route('settings', 'routes/settings/index.ts'),
      route('settings/profile', 'routes/settings/profile/index.tsx'),
      route('settings/account', 'routes/settings/account/index.tsx'),
    ]),

    // the learn mode has one page and no settings tabs, for the same reason practice has
    // none: what a lesson contains follows from the level and the letter scores, and both of
    // those are earned rather than chosen. the syllable mode's two tabs went with it — and the
    // page itself is now the index route above, so what is left here is the old url redirecting
    route('learn', 'routes/learn/index.ts'),

    // the practice mode has one page and no settings tabs: there is nothing to configure when
    // the server picks the text. `practice/next` is a resource route beside it — a loader and no
    // component — because the end of a run is not a navigation and the page fetches from it
    route('practice', 'routes/practice/index.tsx'),
    route('practice/next', 'routes/practice/next.ts'),

    // the socket decides whether the mode is reachable at all, so it is a layout over the one
    // page that needs one.
    //
    // `race` is the whole mode and not a menu in front of it: opening it asks the server for a
    // room and the same page then waits, runs and reports. it was `race/:raceId` for the race
    // itself, and the id bought nothing the store does not already have — a reload finds the
    // visitor's race by asking the socket, not by reading the address bar. What it did buy was
    // a hole: anybody holding the id was put into that race whatever its status.
    //
    // there is no submenu over these, and so no `tabs.tsx`: `race/laps` is off the menu for now
    // and reachable by url alone, which left one tab — and one tab is a submenu saying nothing.
    // Learn and Practice have none for their own reasons. The flying-words game that used to
    // sit at /game is gone entirely
    layout('routes/race/layout.tsx', [
      route('race', 'routes/race/index.tsx'),
    ]),

    // and `race/laps` is deliberately *outside* that layout, url notwithstanding. the layout is
    // the socket: it opens a connection, asks whether the visitor is in a race and holds a
    // loader until that answers. laps needs none of it — it is rows out of postgres — so under
    // the layout it opened a race connection to read its own history, and the page was a
    // spinner in the server markup for as long as the handshake took
    route('race/laps', 'routes/race/laps/index.tsx'),

    // rendered in place rather than redirected to: a 301 onto an error page tells a crawler
    // the url permanently moved, and hides the typo from the visitor. /404 keeps its own url
    // because the pages that used to redirect there still link to it
    route('404', 'routes/not-found/index.tsx'),
    route('*', 'routes/not-found/index.tsx', { id: 'not-found-splat' }),
  ]),
] satisfies RouteConfig;
