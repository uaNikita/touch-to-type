import { useEffect, useState } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';
import _ from 'lodash';

import 'static/plugins/fontawesome-free-5.4.1-web/css/all.min.css';
import 'perfect-scrollbar/css/perfect-scrollbar.css';
import 'react-day-picker/style.css';

import 'static/styles/main.scss';

// both are read by the loader alone, which react-router strips out of the client build along
// with whatever only it imported — this is the one route module allowed to reach the server
import getConfig from './server/config.mts';
import preloadedState from './server/loadContext.mts';

import { defaultsWhichCanBeOverwrittenByLS as defaultsFromLS } from 'constants/defaultState';
import { createAppStore } from 'store';
import { StoreProvider, useActions } from 'store/react';
import { tempLocalStorage } from 'utils';

import GlobalMessageTransitionGroup from 'blocks/GlobalMessageTransitionGroup';
import Footer from 'blocks/Footer';

import type { ReactNode } from 'react';
import type { TextState, UserState } from 'constants/defaultState';
import type { DeepPartial } from 'store/types';
import type { Route } from './+types/root';

// tempLocalStorage keeps the shape opaque — it stores whatever it is handed — so the two
// branches an anonymous visitor's state can carry are named here
interface TempState {
  user?: DeepPartial<UserState>;
  text?: DeepPartial<TextState>;
}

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

export const Layout = ({ children }: { children: ReactNode }) => (
  <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width,initial-scale=1" />
      <link href="//fonts.googleapis.com/css?family=Open+Sans:400,400i,700,700i&amp;subset=latin-ext" rel="stylesheet" />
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

// localStorage is the browser's half of how an anonymous visitor's state survives a reload —
// the cookie half the server already merged before it rendered. its own component because the
// effect needs the store, and the provider below is what puts it in reach
const FromLocalStorage = () => {
  const { setUserState, setTextState } = useActions();

  useEffect(() => {
    const state = tempLocalStorage.get() as TempState;

    if (_.isEmpty(state)) {
      return;
    }

    // spread rather than `_.assign`: the defaults are a module-level constant, and assigning
    // into them would outlive the visit that did it
    setUserState({ ...defaultsFromLS.user, ...state.user });

    setTextState({ ...defaultsFromLS.text, ...state.text });
  }, [setUserState, setTextState]);

  return null;
};

const Root = ({ loaderData }: Route.ComponentProps) => {
  // one store for the life of the page. the server serialised it into the loader data, and now
  // that the state is plain objects it survives the round trip as written
  const [store] = useState(() => createAppStore(loaderData.state));

  return (
    <StoreProvider store={store}>
      <FromLocalStorage />

      <GlobalMessageTransitionGroup />

      <Outlet />

      <Footer />
    </StoreProvider>
  );
};

export default Root;
