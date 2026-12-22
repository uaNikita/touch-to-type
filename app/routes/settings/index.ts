import { localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// the first tab of the two
export const loader = ({ request }: Route.LoaderArgs) => localeRedirect(request, '/settings/profile');
