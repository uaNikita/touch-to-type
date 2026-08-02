import { Link, useNavigate } from 'react-router-dom';

import PureString from 'Blocks/PureString';

import styles from './text-view.module.scss';

const Block = props => {
  const {
    start,
    refresh,
    del,
    typed,
    last,
    id,
  } = props;

  const navigate = useNavigate();

  // starting a text means typing it, which happens on the mode's own page
  const handleStart = () => {
    start();

    navigate('/text');
  };

  const handleDelete = () => {
    del();

    navigate('/text/list');
  };

  return (
    <>
      <div className={styles.actions}>
        <button type="button" className="button" onClick={handleStart}>Start</button>
        <Link to={`/text/${id}/edit`} className="button">Edit</Link>
        <button type="button" className="button" onClick={refresh}>Refresh</button>
        <button type="button" className="button" onClick={handleDelete}>Delete</button>
      </div>

      <p>
        <PureString
          className={styles.typed}
          tag="span"
          string={typed}
          html
        />

        <PureString
          string={last}
          tag="span"
          html
        />
      </p>
    </>
  );
};

export default Block;
