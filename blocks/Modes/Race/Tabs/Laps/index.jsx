import { useNavigate } from 'react-router-dom';

import { useActions } from 'ReduxUtils/react';

import styles from './laps.module.scss';

// placeholder markup — the list below is hardcoded and the tab is unfinished
const Block = () => {
  const { processSetUserSettings } = useActions();

  const navigate = useNavigate();

  const handleStart = () => {
    processSetUserSettings({ mode: 'game' });

    navigate('/race');
  };

  return (
    <>
      <p><strong>Available races</strong></p>
      <ul>
        <li className={styles.item}>First race</li>
        <li className={styles.item}>
          test test test test test

          <button type="button" className="fas fa-flag-checkered" aria-label="Some text" />
        </li>
      </ul>

      <button
        type="button"
        className={`button ${styles.button}`}
        onClick={handleStart}
      >
        Add new race
      </button>
    </>
  );
};

export default Block;
