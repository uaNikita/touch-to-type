import { barePath, localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// the settings' old address, kept for bookmarks and shared links: each tab is under the same
// name in /settings, so what follows the prefix is carried over as it is. it is read off the url
// rather than out of `params`, which are decoded, and a header takes no letter outside latin-1
export const loader = ({ request }: Route.LoaderArgs) => {
  const { pathname } = new URL(request.url);

  return localeRedirect(request, barePath(pathname).replace('/options', '/settings'));
};
