import { useEffect } from 'react';
import _ from 'lodash';
import { Routes, Route } from 'react-router-dom';

import { useActions } from 'store/react';
import type { DeepPartial } from 'store/types';
import Meta from 'blocks/Meta';
import GlobalMessageTransitionGroup from 'blocks/GlobalMessageTransitionGroup';
import VerifyPage from 'blocks/VerifyPage';
import PrivateRoute from 'blocks/PrivateRoute';
import Home from 'blocks/Home';
import Header from 'blocks/Header';
import Modes from 'blocks/Modes';
import SettingsPages from 'blocks/SettingsPages';
import OptionsPages from 'blocks/OptionsPages';
import StatisticPage from 'blocks/StatisticPage';
import Footer from 'blocks/Footer';
import NotFound from 'blocks/NotFound';
import Authorization from 'blocks/Authorization';
import Help from 'blocks/Help';

import { defaultsWhichCanBeOverwrittenByLS as defaultsFromLS } from 'constants/defaultState';
import type { TextState, UserState } from 'constants/defaultState';
import { tempLocalStorage } from 'utils';

// tempLocalStorage keeps the shape opaque — it stores whatever it is handed — so the two
// branches an anonymous visitor's state can carry are named here
interface TempState {
  user?: DeepPartial<UserState>;
  text?: DeepPartial<TextState>;
}

const App = () => {
  const { setUserState, setTextState } = useActions();

  // localStorage is the browser's half of how an anonymous visitor's state survives a
  // reload — the cookie half the server already merged before it rendered
  useEffect(() => {
    const state = tempLocalStorage.get() as TempState;

    if (_.isEmpty(state)) {
      return;
    }

    // spread rather than `_.assign`: the defaults are a module-level constant, and
    // assigning into them would outlive the visit that did it
    setUserState({ ...defaultsFromLS.user, ...state.user });

    setTextState({ ...defaultsFromLS.text, ...state.text });
  }, [setUserState, setTextState]);

  return (
    <>
      <Meta />

      <GlobalMessageTransitionGroup />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/authorization/*" element={<Authorization />} />

        {/* everything below the header. the paths are relative because a nested
            Routes matches against what the parent splat left over */}
        <Route
          path="*"
          element={(
            <>
              <Header />
              <Routes>
                <Route path="404" element={<NotFound />} />
                <Route path="options/*" element={<OptionsPages />} />
                <Route path="statistic" element={<StatisticPage />} />
                <Route path="help" element={<Help />} />
                <Route
                  path="settings/*"
                  element={<PrivateRoute><SettingsPages /></PrivateRoute>}
                />
                <Route path="*" element={<Modes />} />
              </Routes>
            </>
          )}
        />
      </Routes>

      <Footer />
    </>
  );
};

export default App;
