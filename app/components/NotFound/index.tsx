import { Link } from 'react-router';

import styles from './not-found.module.scss';

// the page itself, drawn by two things: the /404 and catch-all routes, and `boundary.tsx`
// beside it, which is what a route throws a 404 into. the status and the metadata belong to
// whichever of those is rendering it, so neither is here
const NotFound = () => (
  <section className={styles.root}>
    <h2 className={styles.status}>
      404
    </h2>

    <div className={styles.text}>
      <h1 className={styles.title}>
        Oops! Page not found
      </h1>
      <p>
        Incorrectly typed address, or such a page on the site no longer exists.
      </p>
      <p>
        Go back to
        {' '}
        <Link to="/">
          home
        </Link>
        .
      </p>
    </div>
  </section>
);

export default NotFound;
