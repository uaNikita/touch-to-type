import { Routes, Route, NavLink } from 'react-router-dom';
import type { NavLinkRenderProps } from 'react-router-dom';
import classNames from 'classnames';

import { Redirect } from 'blocks/serverResponse';
import FlyingWords from './FlyingWords';

const base = '/game';

const menuLinks = [
  {
    url: '/flying-words',
    text: 'Flying words',
  },
];

// v6 replaced activeClassName with a className that is handed the active state
const linkClassName = ({ isActive }: NavLinkRenderProps) => classNames('submenu-link', {
  'submenu-link_selected': isActive,
});

const Block = () => {
  const links = menuLinks.map(({ url: linkUrl, text }) => (
    <NavLink
      key={linkUrl}
      className={linkClassName}
      to={base + linkUrl}
    >
      {text}
    </NavLink>
  ));

  return (
    <div className="sub-layout">
      <nav className="sub-layout__menu">
        {links}
      </nav>
      <div className="sub-layout__content">
        <Routes>
          <Route path="flying-words" element={<FlyingWords />} />
          <Route path="*" element={<Redirect to="/404" />} />
        </Routes>
      </div>
    </div>
  );
};

export default Block;
