import { Routes, Route } from 'react-router-dom';

import Index from './Index';
import Settings from './Settings';

const Block = () => (
  <Routes>
    <Route index element={<Index />} />
    <Route path="*" element={<Settings />} />
  </Routes>
);

export default Block;
