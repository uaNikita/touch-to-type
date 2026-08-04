import { NavLink, Outlet } from 'react-router';
import type { NavLinkRenderProps } from 'react-router';
import classNames from 'classnames';

import { copy, pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

import './syllable.scss';
import styles from './syllable-mode.module.scss';

const base = '/syllable';

const menuLinks = [
  {
    url: '/fingers',
    text: 'By fingers',
  },
  {
    url: '/free',
    text: 'Free',
  },
];

// react-router's own NavLink takes a className that is handed the active state
const linkClassName = ({ isActive }: NavLinkRenderProps) => classNames('submenu-link', {
  'submenu-link_selected': isActive,
});

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.syllable);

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
    <div className={styles.modes}>
      <div className={styles.menu}>
        <h4 className={styles.title}>
          Sets
        </h4>
        {links}
      </div>

      <div className={styles.content}>
        <Outlet />
      </div>
    </div>
  );
};

export default Block;
