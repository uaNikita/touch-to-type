import { NavLink, Outlet } from 'react-router';
import type { NavLinkRenderProps } from 'react-router';
import classNames from 'classnames';

const base = '/race';

// the first tab is the mode's own url rather than one below it, so the labels carry their
// target instead of being kebab-cased into one
const menuLinks = [
  { label: 'Quick start', to: base },
  { label: 'Laps', to: `${base}/laps` },
];

// react-router's own NavLink takes a className that is handed the active state
const linkClassName = ({ isActive }: NavLinkRenderProps) => classNames('submenu-link', {
  'submenu-link_selected': isActive,
});

const Block = () => {
  const links = menuLinks.map(({ label, to }) => (
    <NavLink
      key={to}
      className={linkClassName}
      // the first tab is the section's own url, which every url below it starts with
      end={to === base}
      to={to}
    >
      {label}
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
