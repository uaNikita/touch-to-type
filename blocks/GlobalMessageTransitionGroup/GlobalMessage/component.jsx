import React, { Component } from 'react';
import classNames from 'classnames';

import styles from './global-message.module.styl';

class GlobalMessage extends Component {
  closeTimeout = undefined;

  state = {
    entered: false,
  };

  componentDidMount() {
    const {
      props: {
        close,
      },
    } = this;

    setTimeout(() => this.setState({ entered: true }), 200);

    clearTimeout(this.closeTimeout);

    this.closeTimeout = setTimeout(close, 5300);
  }

  render() {
    const {
      props: {
        message,
        close,
      },
      state: {
        entered,
      },
    } = this;

    return (
      <div className={styles.root}>
        <div className={classNames(styles.content, { [styles.entered]: entered })}>
          <i className={`fas fa-bullhorn ${styles.icon}`} />
          {message}
          <button
            type="button"
            onClick={close}
            className={`fas fa-times ${styles.close}`}
            aria-label="Close"
          />
        </div>
        <div className={classNames(styles.progress, { [styles.entered]: entered })} />
      </div>
    );
  }
}

export default GlobalMessage;
