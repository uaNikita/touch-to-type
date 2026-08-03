import { StaticRouter } from 'react-router-dom';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'constants/defaultState';
import { mergeState } from 'utils';
import { createAppStore, serialize } from 'store';
import { StoreProvider } from 'store/react';
import type { AppStore } from 'store/types';

import { ServerResponseContext } from 'blocks/serverResponse';
import type { ServerResponse } from 'blocks/serverResponse';
import App from 'blocks/App';

// context is the same plain object server/index.cts reads back afterwards; v7's
// StaticRouter has no context prop of its own, so it travels down as react context
const app = (url: string, context: ServerResponse, store: AppStore) => (
  <StoreProvider store={store}>
    <ServerResponseContext value={context}>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </ServerResponseContext>
  </StoreProvider>
);

export {
  app,
  createAppStore,
  serialize,
  mergeState,
  defaults,
  defaultsWhichCanBeOverwrittenByLS,
};
