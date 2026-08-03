import { Routes, Route } from 'react-router-dom';

import Area from './Area';
import Settings from './Settings';

const Block = () => (
  <Routes>
    <Route index element={<Area />} />
    <Route path="*" element={<Settings />} />
  </Routes>
);

export default Block;
