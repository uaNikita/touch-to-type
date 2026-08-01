import { Component } from 'react';
import _ from 'lodash';
import { Switch, Route } from 'react-router-dom';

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
        {/* react 19 hoists this into <head> on its own. charset, viewport and the font
            link never vary by route, so they stay in the server shell rather than
            travelling through the tree */}
        <title>Typing tutor</title>

        <GlobalMessageTransitionGroup />

        <Switch>
          <Route exact path="/" component={Home} />
          <Route path="/verify" component={VerifyPage} />
          <Route path="/authorization" component={Authorization} />

          <Route
            path="/"
            render={() => (
              <>
                <Header />
                <Switch>
                  <Route path="/404" component={NotFound} />
                  <Route path="/options" component={OptionsPages} />
                  <Route path="/statistic" component={StatisticPage} />
                  <Route path="/help" component={Help} />
                  <PrivateRoute path="/settings" component={SettingsPages} />
                  <Route component={Modes} />
                </Switch>
              </>
            )}
          />
        </Switch>

        <Footer />
      </>
    );
  }
}

export default Block;
