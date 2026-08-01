import { Switch, Route } from 'react-router-dom';

import NotFound from 'Blocks/NotFound/component';

import Syllable from './Syllable/component';
import Text from './Text/component';
import Game from './Game/component';
import Race from './Race/container';

const Block = () => (
  <Switch>
    <Route path="/syllable" component={Syllable} />
    <Route path="/text" component={Text} />
    <Route path="/game" component={Game} />
    <Route path="/race" component={Race} />
    {/* rendered in place rather than redirected to /404: a 301 onto an error page
        tells a crawler the url permanently moved, and hides the typo from the user */}
    <Route component={NotFound} />
  </Switch>
);

export default Block;
