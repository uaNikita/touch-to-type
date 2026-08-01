import { Link, Route } from 'react-router-dom';

import styles from './not-found.module.scss';

// StaticRouter passes its context to the render prop, and that is the only way for
// something this deep in the tree to tell the server the response is a 404. in the
// browser staticContext is undefined and this renders nothing
const Status = () => (
  <Route
    render={({ staticContext }) => {
      if (staticContext) {
        staticContext.statusCode = 404;
      }

      return null;
    }}
  />
);

const Block = () => (
  <section className={styles.root}>
    <Status />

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

export default Block;
