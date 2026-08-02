import { Component } from 'react';
import _ from 'lodash';
import { Routes, Route } from 'react-router-dom';

import Meta from 'Blocks/Meta/component';
import GlobalMessageTransitionGroup from 'Blocks/GlobalMessageTransitionGroup/container';
import VerifyPage from 'Blocks/VerifyPage/container';
import PrivateRoute from 'Blocks/PrivateRoute/container';
import Home from 'Blocks/Home/component';
import Header from 'Blocks/Header/component';
import Modes from 'Blocks/Modes/component';
import SettingsPages from 'Blocks/SettingsPages/component';
import OptionsPages from 'Blocks/OptionsPages/component';
import StatisticPage from 'Blocks/StatisticPage/container';
import Footer from 'Blocks/Footer/component';
import NotFound from 'Blocks/NotFound/component';
import Authorization from 'Blocks/Authorization/component';
import Help from 'Blocks/Help/component';

import { defaultsWhichCanBeOverwrittenByLS as defaultsFromLS } from 'Constants/defaultState';
import { tempLocalStorage } from 'Utils';

class Block extends Component {
  componentDidMount() {
    const {
      props: {
        setUserState,
        setTextState,
      },
    } = this;

    const state = tempLocalStorage.get();

    if (!_.isEmpty(state)) {
      let {
        user,
        text,
      } = defaultsFromLS;

      if (state.user) {
        user = _.assign(user, state.user);
      }
      setUserState(user);

      if (state.text) {
        text = _.assign(text, state.text);
      }

      setTextState(text);
    }
  }

  render() {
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
  }
}

export default Block;
