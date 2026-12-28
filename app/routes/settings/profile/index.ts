import { localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// an old address, kept for bookmarks: the profile is the top of the account's tab
export const loader = ({ request }: Route.LoaderArgs) => localeRedirect(request, '/settings/account');
