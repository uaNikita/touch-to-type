import { localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// the learn mode is the home page — it is what a visitor should be doing the moment they
// arrive. this keeps /learn answering, since it is the url a visitor would guess.
//
// a 302 rather than a 301: nothing has been indexed yet, and a permanent redirect a browser has
// cached is the hard kind to take back while the shape of the app is still moving
export const loader = ({ request }: Route.LoaderArgs) => localeRedirect(request, '/');
