import { hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import 'Static/plugins/fontawesome-free-5.4.1-web/css/all.min.css';
import 'perfect-scrollbar/css/perfect-scrollbar.css';
import 'react-day-picker/style.css';

import 'Static/styles/main.scss';

import { createAppStore } from 'ReduxUtils/store';
import { StoreProvider } from 'ReduxUtils/connect';

import App from 'Blocks/App/container';

// the server serialised the whole store into the page, and now that the state is plain
// objects it survives the round trip as written — the Sets it used to hold came back
// from JSON as arrays and had to be converted before the store could be built
const preloadedState = window.PRELOADED_STATE;

delete window.PRELOADED_STATE;

hydrateRoot(
  document.getElementById('root'),
  <StoreProvider store={createAppStore(preloadedState)}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StoreProvider>,
);
