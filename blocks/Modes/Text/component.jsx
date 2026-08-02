import { Routes, Route, useParams } from 'react-router-dom';

import { Redirect } from 'Blocks/serverResponse';
import Index from './Index/component';
import Texts from './Texts/component';
import Text from './Text/component';
import Add from './Add/component';

// v5 wrote the constraint into the path as `:textId(\\d+)` and let anything else fall
// through to the redirect below. v6 dropped pattern params, so the digits check lives
// here — without it /text/abc would render the text page and answer 200
const TextRoute = () => {
  const { textId } = useParams();

  return /^\d+$/.test(textId)
    ? <Text textId={textId} />
    : <Redirect to="/404" />;
};

const TextMode = () => (
  <Routes>
    <Route index element={<Index />} />
    <Route path="list/*" element={<Texts />} />
    <Route path="add" element={<Add />} />
    <Route path=":textId/*" element={<TextRoute />} />
    <Route path="*" element={<Redirect to="/404" />} />
  </Routes>
);

export default TextMode;
