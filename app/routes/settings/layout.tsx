import { NavLink, Outlet } from 'react-router';
import type { NavLinkRenderProps } from 'react-router';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import { pageMeta } from 'constants/meta';
import { useLocale } from 'components/useLocale';
import { localePath } from 'utils/locale';

import type { Route } from './+types/layout';

const base = '/settings';

// the three things there are to set: the keyboard, the line, and the colours of the whole page.
// the layout is part of the keyboard tab — which keys exist and how they are drawn are both
// about the board under the visitor's hands. the fourth tab sets nothing: it is the courses,
// and the one way to start one over. the fifth is the account, and everybody has the tab: without
// one the page says what it would keep
const tabs = ['keypad', 'text', 'appearance', 'courses', 'account'] as const;

// react-router's own NavLink takes a className that is handed the active state
const linkClassName = ({ isActive }: NavLinkRenderProps) => classNames('submenu-link', {
  'submenu-link_selected': isActive,
});

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'settings');

const SettingsLayout = () => {
  const { t } = useTranslation();
  const locale = useLocale();

  const links = tabs.map(name => (
    <NavLink key={name} className={linkClassName} to={localePath(locale, `${base}/${name}`)}>
      {t(`settings.tabs.${name}`)}
    </NavLink>
  ));

  return (
    <div className="sub-layout">
      <nav className="sub-layout__menu">
        {/* the section's name, and the page's only heading: the tabs below say which part of it
            you are on, and none of the pages under them has a title of its own */}
        <h1 className="sub-layout__title">{t('nav.settings')}</h1>

        {links}
      </nav>
      <div className="sub-layout__content">
        <Outlet />
      </div>
    </div>
  );
};

export default SettingsLayout;
