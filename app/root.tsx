import { useEffect, useState } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteLoaderData } from 'react-router';
import { I18nextProvider } from 'react-i18next';

import 'react-day-picker/style.css';

import 'static/styles/main.scss';

// both are read by the loader alone, which react-router strips out of the client build along
// with whatever only it imported — this is the one route module allowed to reach the server
import getConfig from '../server/config.mts';
import { preloadedState } from '../server/loadContext.mts';

import { createAppStore } from 'store';
import { restoreLetters } from 'store/bootstrap';
import { StoreContext, useSelector } from 'store/react';

import GlobalMessageTransitionGroup from 'components/GlobalMessages';
import { useLocale } from 'components/useLocale';
import { i18nFor } from 'constants/i18n';
import Footer from 'components/Footer';

import type { ReactNode } from 'react';
import type { Route } from './+types/root';

// the whole store, built from the request. `preloadedState` is a thunk the express layer put in
// the router context, because that is the only place the cookies and the session exist at once
export const loader = async ({ context }: Route.LoaderArgs) => ({
  state: await context.get(preloadedState)(),

  // canonical and og:url are absolute, and constants/meta.ts builds them out of this
  publicUrl: getConfig('publicUrl'),

  // set on the live site alone, and /privacy says what it sends wherever it is
  analyticsToken: getConfig('analyticsToken'),
});

// the store is created once per page and seeded from this loader, so re-running it on a
// navigation would hand the tree a second store — and a freshly generated lesson with it
export const shouldRevalidate = () => false;

// the theme is a stored preference, so the document can be painted with the right one from the
// first byte — no flash and no blocking script in the head. it is read off the root loader
// rather than out of the store because this component sits above StoreContext; the store is
// what carries it afterwards, and ThemeSync below is the bridge.
//
// the two palettes ride beside it the same way: each names the colours one theme wears, and the
// stylesheet picks whichever the theme in force asks for.
//
// the data may be absent: an error thrown before the loader ran still renders this shell, and
// then follows the visitor's system in our own colours, like a first visit does
export const Layout = ({ children }: { children: ReactNode }) => {
  const data = useRouteLoaderData<typeof loader>('root');
  const locale = useLocale();
  const user = data?.state.user;

  return (
    <html
      lang={locale}
      data-theme={user?.theme ?? 'system'}
      data-light-palette={user?.lightPalette ?? 'default'}
      data-dark-palette={user?.darkPalette ?? 'default'}
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        {/* named rather than left to /favicon.ico, since a search engine takes the icon beside
            a result from the page. the svg is the tab's; scripts/icon.html says why the png
            and the touch icon carry a ground */}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="icon" href="/favicon.png" sizes="96x96" type="image/png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <Meta />
        <Links />
      </head>
      <body>
        <div id="root" className="layout">
          {/* here rather than in Root, so that an error page is in the visitor's language too */}
          <I18nextProvider i18n={i18nFor(locale)}>{children}</I18nextProvider>
        </div>
        <ScrollRestoration />
        <Scripts />
        {/* counts visits without a cookie, so it needs no banner; it follows client-side
            navigation by itself, which is why it is rendered once here rather than per route */}
        {data?.analyticsToken && (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: data.analyticsToken })}
          />
        )}
      </body>
    </html>
  );
};

// <html> is above the tree react re-renders here, so switching the theme is a dom write rather
// than a prop. the attributes the server wrote are already right on the first paint; this is
// what keeps them right after the switch, or a palette picked on /settings/appearance
const ThemeSync = () => {
  const { theme, lightPalette, darkPalette } = useSelector(({ user }) => ({
    theme: user.theme,
    lightPalette: user.lightPalette,
    darkPalette: user.darkPalette,
  }));

  useEffect(() => {
    Object.assign(document.documentElement.dataset, { theme, lightPalette, darkPalette });
  }, [theme, lightPalette, darkPalette]);

  return null;
};

const Root = ({ loaderData }: Route.ComponentProps) => {
  // one store for the life of the page. the server serialised it into the loader data, and now
  // that the state is plain objects it survives the round trip as written
  const [store] = useState(() => createAppStore(loaderData.state));

  // in an effect, after the page has hydrated: the scores change what the caps draw, and the
  // first render has to be the markup the server sent
  useEffect(() => restoreLetters(store), [store]);

  return (
    <StoreContext value={store}>
      <ThemeSync />

      <GlobalMessageTransitionGroup />

      <Outlet />

      <Footer />
    </StoreContext>
  );
};

export default Root;
