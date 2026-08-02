import { Routes, Route } from 'react-router-dom';

import Index from './Index/component';
import Settings from './Settings/component';

const Block = () => (
  <Routes>
    <Route index element={<Index />} />
    <Route path="*" element={<Settings />} />
  </Routes>
);

export default Block;
