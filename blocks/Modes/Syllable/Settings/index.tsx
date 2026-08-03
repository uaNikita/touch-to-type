import { Routes, Route, NavLink } from 'react-router-dom';
import type { NavLinkRenderProps } from 'react-router-dom';
import classNames from 'classnames';

import { Redirect } from 'blocks/serverResponse';
import Fingers from './Fingers';
import Free from './Free';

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
    <div className={styles.modes}>
      <div className={styles.menu}>
        <h4 className={styles.title}>
          Sets
        </h4>
        {links}
      </div>

      <div className={styles.content}>
        <Routes>
          <Route path="fingers" element={<Fingers />} />
          <Route path="free" element={<Free />} />
          <Route path="*" element={<Redirect to="/404" />} />
        </Routes>
      </div>
    </div>
  );
};

export default Block;
