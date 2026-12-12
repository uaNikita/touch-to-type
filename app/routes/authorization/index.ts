import { localeRedirect } from 'utils/locale';

import type { Route } from './+types/index';

// /authorization has no page of its own. this was `<Route index element={<Redirect …>}>`, which
// on the server could only report the target back out through a react context; a loader returns
// the redirect as the response, so it never renders anything at all
export const loader = ({ request }: Route.LoaderArgs) => localeRedirect(request, '/authorization/sign-in');
