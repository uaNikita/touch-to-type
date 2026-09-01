import { Outlet } from 'react-router';

import { copy, pageMeta } from 'constants/meta';
import Logo from 'components/Logo';

import type { Route } from './+types/index';

import styles from './authorization.module.scss';
import './auth.scss';

// the section's own metadata. sign-in, sign-up and restore-access say something more specific
// and export their own; sign-out has nothing to add and inherits this
export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.authorization);

const Block = () => (
  <>
    <div className={styles.header}>
      <Logo />
    </div>

    {/* the same landmark the rest of the app has — these four pages sit outside the header's
        layout, so they would otherwise be the only ones without one */}
    <main>
      <Outlet />
    </main>
  </>
);

export default Block;
