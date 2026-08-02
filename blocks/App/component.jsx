import { useEffect } from 'react';
import _ from 'lodash';
import { Routes, Route } from 'react-router-dom';

import { useActions } from 'ReduxUtils/react';
import Meta from 'Blocks/Meta/component';
import GlobalMessageTransitionGroup from 'Blocks/GlobalMessageTransitionGroup/component';
import VerifyPage from 'Blocks/VerifyPage/component';
import PrivateRoute from 'Blocks/PrivateRoute/component';
import Home from 'Blocks/Home/component';
import Header from 'Blocks/Header/component';
import Modes from 'Blocks/Modes/component';
import SettingsPages from 'Blocks/SettingsPages/component';
import OptionsPages from 'Blocks/OptionsPages/component';
import StatisticPage from 'Blocks/StatisticPage/component';
import Footer from 'Blocks/Footer/component';
import NotFound from 'Blocks/NotFound/component';
import Authorization from 'Blocks/Authorization/component';
import Help from 'Blocks/Help/component';

import { defaultsWhichCanBeOverwrittenByLS as defaultsFromLS } from 'Constants/defaultState';
import { tempLocalStorage } from 'Utils';

const App = () => {
  const { setUserState, setTextState } = useActions();

  // localStorage is the browser's half of how an anonymous visitor's state survives a
  // reload — the cookie half the server already merged before it rendered
  useEffect(() => {
    const state = tempLocalStorage.get();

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
