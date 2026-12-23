import { data } from 'react-router';

import { pageMeta } from 'constants/meta';
import NotFound from 'components/NotFound';
import { readable } from 'components/KeyboardNeeded/keyboardless';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'notFound');

// a wrong address is wrong on a phone too, and saying so is more use than the notice
export const handle = readable;

// the page is rendered in place and the response says 404, which is what `Status` reported back
// out through a react context before there was a loader to say it here. it is not a redirect for
// the same reason it never was: a 301 onto an error page tells a crawler the url permanently
// moved, and hides the mistyped address from the visitor.
// nothing sets X-Robots-Tag here on top of what app.mts already does for /404 and the switch:
// the status is what keeps this out of an index, since a crawler does not index an error
export const loader = () => data(null, { status: 404 });

export default NotFound;
