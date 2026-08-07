import { useNavigate } from 'react-router';

import { Flag } from 'lucide-react';

import styles from './laps.module.scss';

// placeholder markup — the list below is hardcoded and the tab is unfinished
const Block = () => {
  const navigate = useNavigate();

  // this used to write `mode: 'game'` on the way out — on the *race* tab. the field it wrote is
  // gone, and the wrong value with it
  const handleStart = () => {
    navigate('/race');
  };

  return (
    <>
      <p><strong>Available races</strong></p>
      <ul>
        <li className={styles.item}>First race</li>
        <li className={styles.item}>
          test test test test test

          <button type="button" aria-label="Some text">
            <Flag />
          </button>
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
