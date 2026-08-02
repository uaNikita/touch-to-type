import {
  Routes,
  Route,
  Link,
  useLocation,
} from 'react-router-dom';

import { Redirect } from 'blocks/serverResponse';
import Profile from './Profile';
import Account from './Account';

const base = '/settings';

interface MenuLink {
  pathname: string;
  text: string;
}

const menuLinks: MenuLink[] = [
  {
    pathname: '/profile',
    text: 'Profile',
  },
  {
    pathname: '/account',
    text: 'Account',
  },
];

const Block = () => {
  const location = useLocation();

  const links = menuLinks.map(({ pathname, text }) => {
    const re = new RegExp(`^${base}${pathname}$`);

    return re.test(location.pathname)
      ? (
        <span key={pathname} className="submenu-link submenu-link_selected">
          {text}
        </span>
      )
      : (
        <Link key={pathname} className="submenu-link" to={`${base}${pathname}`}>
          {text}
        </Link>
      );
  });

  return (
    <div className="sub-layout">
      <nav className="sub-layout__menu">
        {links}
      </nav>
      <div className="sub-layout__content">
        <Routes>
          <Route index element={<Redirect to={`${base}/profile`} />} />
          <Route path="profile" element={<Profile />} />
          <Route path="account" element={<Account />} />
          <Route path="*" element={<Redirect to="/404" />} />
        </Routes>
      </div>
    </div>
  );
};

export default Block;
