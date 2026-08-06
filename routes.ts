import {
  index, layout, route, type RouteConfig,
} from '@react-router/dev/routes';

// the whole url surface of the app, in one place. it used to be thirteen nested <Routes>
// blocks spread through blocks/, which is why a 404 needed a channel back out to express and
// a param could not share a segment with static text — neither is true of a flat tree.
//
// paths are absolute even inside a layout(): a layout adds a component around its children,
// not a path segment, so the tabs and the page they frame can nest without the url doing so.
export default [
  route('robots.txt', 'robotsTxt.ts'),

  route('verify', 'blocks/VerifyPage/index.tsx'),

  layout('blocks/Authorization/index.tsx', [
    route('authorization', 'blocks/Authorization/toSignIn.ts'),
    route('authorization/sign-in', 'blocks/Authorization/SignIn/index.tsx'),
    route('authorization/sign-up', 'blocks/Authorization/SignUp/index.tsx'),
    route('authorization/sign-out', 'blocks/Authorization/SignOut/index.tsx'),
    route('authorization/restore-access', 'blocks/Authorization/RestoreAccess/index.tsx'),
  ]),

  // everything below the header, which is every page but the two above
  layout('blocks/Header/layout.tsx', [
    index('blocks/Home/index.tsx'),
    route('help', 'blocks/Help/index.tsx'),
    route('statistic', 'blocks/StatisticPage/index.tsx'),

    layout('blocks/OptionsPages/index.tsx', [
      route('options', 'blocks/OptionsPages/toKeyboard.ts'),
      route('options/keyboard', 'blocks/OptionsPages/Keyboard/index.tsx'),
    ]),

    // the redirect sits inside the layout so that the guard on it runs first: a visitor without
    // a session is sent to sign-in rather than bounced through /settings/profile on the way
    layout('blocks/SettingsPages/index.tsx', [
      route('settings', 'blocks/SettingsPages/toProfile.ts'),
      route('settings/profile', 'blocks/SettingsPages/Profile/index.tsx'),
      route('settings/account', 'blocks/SettingsPages/Account/index.tsx'),
    ]),

    // the learn mode has one page and no settings tabs, for the same reason practice has
    // none: what a lesson contains follows from the level and the letter scores, and both of
    // those are earned rather than chosen. the syllable mode's two tabs went with it
    route('learn', 'blocks/Modes/Learn/index.tsx'),

    // the practice mode has one page and no settings tabs: there is nothing to configure when
    // the server picks the text. `practice/next` is a resource route beside it — a loader and no
    // component — because the end of a run is not a navigation and the page fetches from it
    route('practice', 'blocks/Modes/Practice/index.tsx'),
    route('practice/next', 'blocks/Modes/Practice/next.ts'),

    route('game', 'blocks/Modes/Game/Area/index.tsx'),
    layout('blocks/Modes/Game/Settings/index.tsx', [
      route('game/flying-words', 'blocks/Modes/Game/Settings/FlyingWords/index.tsx'),
    ]),

    // the socket decides whether the tabs are reachable at all, so the mode is a layout over
    // both. `race/:raceId` no longer has to be read off the pathname by hand: a static segment
    // outranks a dynamic one here, so quick-start and laps win their own urls
    layout('blocks/Modes/Race/index.tsx', [
      route('race', 'blocks/Modes/Race/Tabs/toQuickStart.ts'),
      route('race/:raceId', 'blocks/Modes/Race/Race/index.tsx'),
      layout('blocks/Modes/Race/Tabs/index.tsx', [
        route('race/quick-start', 'blocks/Modes/Race/Tabs/QuickStart/index.tsx'),
        route('race/laps', 'blocks/Modes/Race/Tabs/Laps/index.tsx'),
      ]),
    ]),

    // rendered in place rather than redirected to: a 301 onto an error page tells a crawler
    // the url permanently moved, and hides the typo from the visitor. /404 keeps its own url
    // because the pages that used to redirect there still link to it
    route('404', 'blocks/NotFound/index.tsx'),
    route('*', 'blocks/NotFound/index.tsx', { id: 'not-found-splat' }),
  ]),
] satisfies RouteConfig;
