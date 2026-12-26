import { localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// the profile had a tab of its own once, and is the top of the account's now
export const loader = ({ request }: Route.LoaderArgs) => localeRedirect(request, '/settings/account');
