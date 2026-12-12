import { localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// the first tab of the two, which is what /settings used to redirect to from inside the tree
export const loader = ({ request }: Route.LoaderArgs) => localeRedirect(request, '/settings/profile');
