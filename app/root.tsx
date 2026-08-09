import { useEffect, useState } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteLoaderData } from 'react-router';

import 'perfect-scrollbar/css/perfect-scrollbar.css';
import 'react-day-picker/style.css';

import 'static/styles/main.scss';

// both are read by the loader alone, which react-router strips out of the client build along
// with whatever only it imported — this is the one route module allowed to reach the server
import getConfig from '../server/config.mts';
import preloadedState from '../server/loadContext.mts';

import { createAppStore } from 'store';
import { StoreProvider, useSelector } from 'store/react';

import GlobalMessageTransitionGroup from 'components/GlobalMessages';
import Footer from 'components/Footer';

import type { ReactNode } from 'react';
import type { Route } from './+types/root';

// the whole store, built from the request. `preloadedState` is a thunk the express layer put in
// the router context, because that is the only place the cookies and the session exist at once
export const loader = async ({ context }: Route.LoaderArgs) => ({
  state: await context.get(preloadedState)(),

  // canonical and og:url are absolute, and constants/meta.ts builds them out of this
  publicUrl: getConfig('publicUrl'),
});

// the store is created once per page and seeded from this loader, so re-running it on a
// navigation would hand the tree a second store — and a freshly generated lesson with it
export const shouldRevalidate = () => false;

// the theme is a stored preference, so the document can be painted with the right one from the
// first byte — no flash and no blocking script in the head. it is read off the root loader
// rather than out of the store because this component sits above StoreProvider; the store is
// what carries it afterwards, and ThemeSync below is the bridge.
//
// the data may be absent: an error thrown before the loader ran still renders this shell
export const Layout = ({ children }: { children: ReactNode }) => {
  const data = useRouteLoaderData<typeof loader>('root');

  return (
    <html lang="en" data-theme={data?.state.user.theme ?? 'light'}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        {/* Inter for the interface, Source Serif 4 for the typing line's serif mode. the
            design's stylesheet pulls both with an @import, which would block the render
            behind our own css rather than beside it */}
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap"
        />
        <Meta />
        <Links />
      </head>
      <body>
        <div id="root" className="layout">
          {children}
        </div>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
};

// <html> is above the tree react re-renders here, so switching the theme is a dom write rather
// than a prop. the attribute the server wrote is already right on the first paint; this is what
// keeps it right after the toggle
const ThemeSync = () => {
  const theme = useSelector(({ user }) => user.theme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return null;
};

const Root = ({ loaderData }: Route.ComponentProps) => {
  // one store for the life of the page. the server serialised it into the loader data, and now
  // that the state is plain objects it survives the round trip as written
  const [store] = useState(() => createAppStore(loaderData.state));

  return (
    <StoreProvider store={store}>
      <ThemeSync />

      <GlobalMessageTransitionGroup />

      <Outlet />

      <Footer />
    </StoreProvider>
  );
};

export default Root;
