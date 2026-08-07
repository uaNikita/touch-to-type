import { copy, pageMeta } from 'constants/meta';
import SignInForm from 'components/SignInForm';

import type { Route } from './+types/index';

// the page is the form and nothing else. the form itself lives in components/ because the
// header's user menu renders the same one in a drop-down, and a component may not import a
// route module — so what stays here is what only a route has: its metadata
export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.signIn);

export default SignInForm;
