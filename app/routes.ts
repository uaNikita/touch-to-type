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
// so this table and the tree beside it say the same thing twice on purpose. the two names that
// are not a url segment are `layout.tsx` (a component around its children) and `tabs.tsx` (the
// submenu over a mode's settings, which the mode's own page deliberately sits outside of).
export default [
  route('robots.txt', 'routes/robots-txt.ts'),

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

    // the socket decides whether the tabs are reachable at all, so the mode is a layout over
    // both. `race/:raceId` no longer has to be read off the pathname by hand: a static segment
    // outranks a dynamic one here, so the tabs win their own urls.
    //
    // `race` itself is the page that starts a race rather than a redirect at a tab: the mode
    // has one way in, and a url that only bounced somewhere else was the section behaving like
    // a menu. the flying-words game that used to sit at /game is gone entirely
    layout('routes/race/layout.tsx', [
      route('race/:raceId', 'routes/race/$raceId/index.tsx'),
      layout('routes/race/tabs.tsx', [
        route('race', 'routes/race/index.tsx'),
        route('race/laps', 'routes/race/laps/index.tsx'),
      ]),
    ]),

    // rendered in place rather than redirected to: a 301 onto an error page tells a crawler
    // the url permanently moved, and hides the typo from the visitor. /404 keeps its own url
    // because the pages that used to redirect there still link to it
    route('404', 'routes/not-found/index.tsx'),
    route('*', 'routes/not-found/index.tsx', { id: 'not-found-splat' }),
  ]),
] satisfies RouteConfig;
