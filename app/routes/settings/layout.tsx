import { NavLink, Outlet } from 'react-router';
import type { NavLinkRenderProps } from 'react-router';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import { pageMeta } from 'constants/meta';
import { useLocale } from 'components/useLocale';
import { useSelector } from 'store/react';
import { localePath } from 'utils/locale';

import type { Route } from './+types/layout';

const base = '/settings';

// the three things there are to set: the keyboard, the line, and the colours of the whole page.
// the layout is part of the keyboard tab — which keys exist and how they are drawn are both
// about the board under the visitor's hands. the fourth tab sets nothing: it is the courses,
// and the one way to start one over
const tabs = ['keypad', 'text', 'appearance', 'courses'] as const;

// react-router's own NavLink takes a className that is handed the active state
const linkClassName = ({ isActive }: NavLinkRenderProps) => classNames('submenu-link', {
  'submenu-link_selected': isActive,
});

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'settings');

// the section is open to everybody, so it guards nothing: the account tab is the one that needs
// a session, and its own loader asks for one
const SettingsLayout = () => {
  const { t } = useTranslation();
  const locale = useLocale();
  const signedIn = useSelector(({ user }) => Boolean(user.id));

  const tab = (to: string, text: string) => (
    <NavLink key={to} className={linkClassName} to={localePath(locale, to)}>
      {text}
    </NavLink>
  );

  return (
    <div className="sub-layout">
      <nav className="sub-layout__menu">
        {/* the section's name, and the page's only heading: the tabs below say which part of it
            you are on, and none of the pages under them has a title of its own */}
        <h1 className="sub-layout__title">{t('nav.settings')}</h1>

        {tabs.map(name => tab(`${base}/${name}`, t(`settings.tabs.${name}`)))}

        {/* a visitor without an account is offered the way to one where the tab would be */}
        {signedIn
          ? tab(`${base}/account`, t('settings.tabs.account'))
          : tab('/authorization/sign-in', t('header.signIn'))}
      </nav>
      <div className="sub-layout__content">
        <Outlet />
      </div>
    </div>
  );
};

export default SettingsLayout;
