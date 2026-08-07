import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames';

import { useActions } from 'store/react';

import styles from './global-message.module.scss';

// the parent keys this on the message, so a new one remounts and both timers start over.
// `entered` is what the transition animates against — it is set a frame or two after the
// mount rather than during it, or there would be nothing to transition from
const GlobalMessage = ({ message }: { message: string }) => {
  const [entered, setEntered] = useState(false);

  const { setGlobalMessage } = useActions();

  const close = useCallback(() => setGlobalMessage(false), [setGlobalMessage]);

  useEffect(() => {
    const enter = setTimeout(() => setEntered(true), 200);
    const dismiss = setTimeout(close, 5300);

    return () => {
      clearTimeout(enter);
      clearTimeout(dismiss);
    };
  }, [close]);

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
};

export default GlobalMessage;
