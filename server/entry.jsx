import { StaticRouter } from 'react-router-dom';

import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'Constants/defaultState';
import { mergeState } from 'Utils';
import { createAppStore, serialize } from 'ReduxUtils/store';
import { StoreProvider } from 'ReduxUtils/connect';

import { ServerResponseContext } from 'Blocks/serverResponse';
import App from 'Blocks/App/container';

// context is the same plain object server/index.js reads back afterwards; v7's
// StaticRouter has no context prop of its own, so it travels down as react context
const app = (url, context, store) => (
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
