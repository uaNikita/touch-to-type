import { Link, useNavigate } from 'react-router-dom';

import { useActions } from 'store/react';
import PureString from 'blocks/PureString';

import styles from './text-view.module.scss';

interface ViewProps {
  typed: string;
  last: string;
  id: number;
}

const Block = ({ typed, last, id }: ViewProps) => {
  const {
    processSelectText,
    processSetUserSettings,
    processRefreshText,
    processRemoveText,
  } = useActions();

  const navigate = useNavigate();

  // starting a text means typing it, which happens on the mode's own page
  const handleStart = () => {
    processSelectText(id);

    processSetUserSettings({ mode: 'text' });

    navigate('/text');
  };

  const refresh = () => processRefreshText(id);

  const handleDelete = () => {
    processRemoveText(id);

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
