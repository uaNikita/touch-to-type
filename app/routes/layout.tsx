import { Outlet } from 'react-router';

import Header from 'components/Header';

// everything but /verify and /authorization sits under the header, so it is a layout route
// rather than something each page renders for itself — which is what Home used to do
const Layout = () => (
  <>
    <Header />

    <Outlet />
  </>
);

export default Layout;
