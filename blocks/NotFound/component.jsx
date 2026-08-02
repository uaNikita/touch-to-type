import { Link } from 'react-router-dom';

import { Status } from 'Blocks/serverResponse';

import styles from './not-found.module.scss';

const Block = () => (
  <section className={styles.root}>
    {/* the only way something this deep in the tree can tell the server the response
        is a 404; in the browser it renders nothing */}
    <Status code={404} />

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
