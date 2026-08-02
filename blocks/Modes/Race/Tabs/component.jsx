import { Routes, Route, NavLink } from 'react-router-dom';
import classNames from 'classnames';
import _ from 'lodash';

import { Redirect } from 'Blocks/serverResponse';
import QuickStart from './QuickStart/container';
import Laps from './Laps/container';

const base = '/race';

const menuLinks = [
  'Quick start',
  'Laps',
];

// v6 replaced activeClassName with a className that is handed the active state
const linkClassName = ({ isActive }) => classNames('submenu-link', {
  'submenu-link_selected': isActive,
});

const Block = () => {
  const links = menuLinks.map(item => (
    <NavLink
      key={item}
      className={linkClassName}
      to={`${base}/${_.kebabCase(item)}`}
    >
      {item}
    </NavLink>
  ));

  return (
    <div className="sub-layout">
      <nav className="sub-layout__menu">
        {links}
      </nav>
      <div className="sub-layout__content">
        <Routes>
          <Route index element={<Redirect to={`${base}/quick-start`} />} />
          <Route path="quick-start" element={<QuickStart />} />
          <Route path="laps" element={<Laps />} />
          <Route path="*" element={<Redirect to="/404" />} />
        </Routes>
      </div>
    </div>
  );
};

export default Block;
