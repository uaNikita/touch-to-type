import { localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// /authorization has no page of its own: the loader returns the redirect as the response,
// so nothing renders at all
export const loader = ({ request }: Route.LoaderArgs) => localeRedirect(request, '/authorization/sign-in');
