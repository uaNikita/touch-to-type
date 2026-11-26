import { Outlet } from 'react-router';

import { copy, pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

// the section's own metadata, and by now that is all it is for: sign-in, sign-up and
// restore-access say something more specific and export their own, and sign-out has nothing
// to add and inherits this.
//
// the chrome moved out from under it into components/AuthPage — the top row's link is
// different on every page here, and /verify is the same screen from outside this layout
export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.authorization);

const AuthorizationLayout = () => <Outlet />;

export default AuthorizationLayout;
