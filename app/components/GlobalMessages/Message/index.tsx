import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import { useMainActions } from 'store/react';
import { Megaphone, X } from 'lucide-react';

import Join from './Join';

import styles from './global-message.module.scss';

// the parent keys this on the message, so a new one remounts and both timers start over.
// `entered` is what the transition animates against — it is set a frame or two after the
// mount rather than during it, or there would be nothing to transition from
const GlobalMessage = ({ text, join }: { text: string; join?: string }) => {
  const [entered, setEntered] = useState(false);

  const { setGlobalMessage } = useMainActions();
  const { t } = useTranslation();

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
    // a message here arrives from a request or with a new lesson rather than from anything the
    // visitor just did, and it takes itself away after five seconds — so without a live region
    // a screen reader is never told, and the one channel the app has for saying "that failed"
    // says nothing at all. `status` rather than `alert`: it is announced at the next pause instead
    // of interrupting, which is right for something that also carries successes
    <div className={classNames(styles.root, { [styles.entered]: entered })} role="status">
      <div className={styles.content}>
        {join ? <Join letters={join} /> : <Megaphone className={styles.icon} />}
        <span className={styles.text}>{text}</span>
        <button
          type="button"
          onClick={close}
          className={classNames('icon-button', styles.close)}
          aria-label={t('form.close')}
        >
          <X />
        </button>
      </div>
      <div className={styles.progress} />
    </div>
  );
};

export default GlobalMessage;
