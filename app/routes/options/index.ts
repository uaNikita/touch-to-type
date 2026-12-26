import { localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// the settings' old address, kept for bookmarks and shared links: each tab is under the same
// name in /settings, so what follows the prefix is carried over as it is
export const loader = ({ request, params }: Route.LoaderArgs) => (
  localeRedirect(request, params['*'] ? `/settings/${params['*']}` : '/settings')
);
