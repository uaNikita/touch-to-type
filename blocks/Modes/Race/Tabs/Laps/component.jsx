import React, { Component } from 'react';

import styles from './laps.module.styl';

class Block extends Component {
  speedUp = () => {

  };

  render() {
    const {
      props: {
        start,
      },
    } = this;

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
          onClick={start}
        >
          Add new race
        </button>
      </>
    );
  }
}

export default Block;
