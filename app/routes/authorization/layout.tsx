import { Outlet } from 'react-router';

import { pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

// the section's own metadata, and that is all it is for: sign-in, sign-up and restore-access say
// something more specific and export their own, and sign-out inherits this. the chrome is
// components/AuthPage's, since the top row's link is different on every page here and /verify is
// the same screen from outside this layout
export const meta = (args: Route.MetaArgs) => pageMeta(args, 'authorization');

const AuthorizationLayout = () => <Outlet />;

export default AuthorizationLayout;
