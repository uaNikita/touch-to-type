import { localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// the section opens on the keyboard, which is the first tab and the one setting a visitor is
// most likely to have come here for
export const loader = ({ request }: Route.LoaderArgs) => localeRedirect(request, '/settings/keypad');
