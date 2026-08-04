import { Link, useNavigate, useOutletContext } from 'react-router';

import { useActions } from 'store/react';
import PureString from 'blocks/PureString';

import type { TextEntity } from 'constants/defaultState';

import styles from './text-view.module.scss';

const Block = () => {
  // the parent route resolved the id and found the text; this is how a layout hands it down
  const { typed, last, id } = useOutletContext<TextEntity>();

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
