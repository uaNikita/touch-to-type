import { Outlet } from 'react-router';

import Header from 'components/Header';

// everything but /verify and /authorization sits under the header, so it is a layout route
// rather than something each page renders for itself — which is what Home used to do.
//
// the <main> is what lets a keyboard or a screen reader skip the header and land on the page,
// and it is here rather than in each page for the same reason the header is. it keeps the
// column flex the pages are written against — see `.layout > main` in the stylesheet
const Layout = () => (
  <>
    <Header />

    <main>
      <Outlet />
    </main>
  </>
);

export default Layout;
