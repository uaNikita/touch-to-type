import { Link } from 'react-router';

import { copy, pageMeta } from 'constants/meta';
import { sections } from 'components/sections';

import type { Route } from './+types/index';

import styles from './home.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.home);

// the header used to be rendered here, because / was the one route outside the branch that
// carried it. it is a layout route now, and this is the index route under it.
//
// the four come from components/sections rather than being listed again — this page and the header
// offered different sets for a while, and the multiplayer race was in both while it worked in
// neither
const Block = () => (
  <div className={styles.activities}>
    {sections.map(({ to, label, Icon }) => (
      <Link key={to} className={styles.activity} to={to}>
        <Icon />

        <span>{label}</span>
      </Link>
    ))}
  </div>
);

export default Block;
