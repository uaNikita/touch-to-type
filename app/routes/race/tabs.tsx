import { NavLink, Outlet } from 'react-router';
import type { NavLinkRenderProps } from 'react-router';
import classNames from 'classnames';
import _ from 'lodash';

const base = '/race';

const menuLinks = [
  'Quick start',
  'Laps',
];

// react-router's own NavLink takes a className that is handed the active state
const linkClassName = ({ isActive }: NavLinkRenderProps) => classNames('submenu-link', {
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
        <Outlet />
      </div>
    </div>
  );
};

export default Block;
