import reducer from 'ReduxUtils/reducer';
import { Provider } from 'react-redux';
import { StaticRouter } from 'react-router-dom';
import { defaults, defaultsWhichCanBeOverwrittenByLS } from 'Constants/defaultState';
import { mergeState } from 'Utils';
import { setState as setFetchState } from 'ReduxUtils/reducers/fetch';
import { init, getData } from 'ReduxUtils/reducers/main';

import { ServerResponseContext } from 'Blocks/serverResponse';
import App from 'Blocks/App/container';

// context is the same plain object server/index.js reads back afterwards; v7's
// StaticRouter has no context prop of its own, so it travels down as react context
const app = (url, context, store) => (
  <Provider store={store}>
    <ServerResponseContext value={context}>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </ServerResponseContext>
  </Provider>
);

export {
  app,
  reducer,
  defaults,
  defaultsWhichCanBeOverwrittenByLS,
  mergeState,
  setFetchState,
  init,
  getData,
};
