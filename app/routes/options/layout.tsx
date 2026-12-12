import { NavLink, Outlet } from 'react-router';
import type { NavLinkRenderProps } from 'react-router';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import { copy, pageMeta } from 'constants/meta';
import { useLocale } from 'components/useLocale';
import { localePath } from 'utils/locale';

import type { Route } from './+types/layout';

const base = '/options';

// the two things there are to set: the keyboard and the line. the layout used to be a third
// page beside them, which split one question in half — which keys exist and how they are
// drawn are both about the board under the visitor's hands
const menuLinks = [
  {
    url: '/keypad',
    text: 'keypad',
  },
  {
    url: '/text',
    text: 'text',
  },
] as const;

// react-router's own NavLink takes a className that is handed the active state
const linkClassName = ({ isActive }: NavLinkRenderProps) => classNames('submenu-link', {
  'submenu-link_selected': isActive,
});

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.options);

const OptionsLayout = () => {
  const { t } = useTranslation();
  const locale = useLocale();

  const links = menuLinks.map(({ url: linkUrl, text }) => (
    <NavLink
      key={linkUrl}
      className={linkClassName}
      to={localePath(locale, base + linkUrl)}
    >
      {t(`options.tabs.${text}`)}
    </NavLink>
  ));

  return (
    <div className="sub-layout">
      <nav className="sub-layout__menu">
        {/* the section's name, and the page's only heading: the two tabs below say which half
            of it you are on, and neither of the pages under them has a title of its own */}
        <h1 className="sub-layout__title">{t('nav.options')}</h1>

        {links}
      </nav>
      <div className="sub-layout__content">
        <Outlet />
      </div>
    </div>
  );
};

export default OptionsLayout;
