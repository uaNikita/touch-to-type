import { Routes, Route } from 'react-router-dom';

import NotFound from 'Blocks/NotFound';

import Syllable from './Syllable';
import Text from './Text';
import Game from './Game';
import Race from './Race';

const Block = () => (
  <Routes>
    <Route path="syllable/*" element={<Syllable />} />
    <Route path="text/*" element={<Text />} />
    <Route path="game/*" element={<Game />} />
    <Route path="race/*" element={<Race />} />
    {/* rendered in place rather than redirected to /404: a 301 onto an error page
        tells a crawler the url permanently moved, and hides the typo from the user */}
    <Route path="*" element={<NotFound />} />
  </Routes>
);

export default Block;
