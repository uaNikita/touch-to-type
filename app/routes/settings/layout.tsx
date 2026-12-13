import { Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { copy, pageMeta } from 'constants/meta';
import { barePath, localeRedirect } from 'utils/locale';

import { getSessionUserFromRequest } from '../../../server/controllers/api/authenticate.mts';

import type { Route } from './+types/layout';

const base = '/settings';

const menuLinks = [
  {
    pathname: '/profile',
    text: 'profile',
  },
  {
    pathname: '/account',
    text: 'account',
  },
] as const;

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.settings);

// this was blocks/PrivateRoute, which read user.email out of the store and rendered a redirect.
// asking the session directly is both earlier and truthier: nothing of the page is rendered for
// a visitor without one, and the check does not depend on the store having been hydrated yet
export const loader = async ({ request }: Route.LoaderArgs) => {
  if (!await getSessionUserFromRequest(request)) {
    throw localeRedirect(request, '/authorization/sign-in');
  }

  return null;
};

const SettingsLayout = () => {
  const location = useLocation();
  const { t } = useTranslation();

  const links = menuLinks.map(({ pathname, text }) => {
    const re = new RegExp(`^${base}${pathname}$`);

    return re.test(barePath(location.pathname))
      ? (
        <span key={pathname} className="submenu-link submenu-link_selected">
          {t(`settings.tabs.${text}`)}
        </span>
      )
      : (
        <Link key={pathname} className="submenu-link" to={`${base}${pathname}`}>
          {t(`settings.tabs.${text}`)}
        </Link>
      );
  });

  return (
    <div className="sub-layout">
      <nav className="sub-layout__menu">
        {/* the section's name, and the page's only heading — the same shape /options has */}
        <h1 className="sub-layout__title">{t('settings.title')}</h1>

        {links}
      </nav>
      <div className="sub-layout__content">
        <Outlet />
      </div>
    </div>
  );
};

export default SettingsLayout;
