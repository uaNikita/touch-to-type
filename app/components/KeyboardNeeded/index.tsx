import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Button from 'components/Button';
import Link from 'components/Link';
import { site } from 'constants/site';

import styles from './keyboard-needed.module.scss';

// what a phone is shown in place of a page that needs typing. it is always in the markup under
// such a page and the stylesheet decides which of the two is drawn — see `.layout > main` in
// _layout.scss — because a server cannot tell a phone from a computer and the first paint has to
// be right. so its heading is an <h1> beside the page's own, and only one is ever drawn: the
// other is display: none, which takes it out of what a screen reader reads as well.
//
// what it offers is the link, sent on: a phone's share sheet where there is one, so the visitor
// can mail or message it to the computer they will open it on, and the clipboard where there is
// not. then the two pages that read well here
const KeyboardNeeded = () => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const send = () => {
    const url = window.location.href;

    if (navigator.share) {
      // a share the visitor closes rejects, and that is an answer rather than a failure
      navigator.share({ title: site, url }).catch(() => undefined);

      return;
    }

    navigator.clipboard?.writeText(url).then(() => setCopied(true), () => undefined);
  };

  return (
    <div className={`keyboard-needed ${styles.root}`}>
      <span className={styles.kicker}>{t('keyboardNeeded.kicker')}</span>

      <h1 className={styles.title}>{t('keyboardNeeded.title')}</h1>

      <p className={styles.text}>{t('keyboardNeeded.what', { site })}</p>
      <p className={styles.text}>{t('keyboardNeeded.why')}</p>

      <Button className={styles.send} onClick={send}>
        {copied ? t('keyboardNeeded.copied') : t('keyboardNeeded.send')}
      </Button>

      <div className={styles.reading}>
        <span>{t('keyboardNeeded.meanwhile')}</span>
        <Link to="/guide">{t('footer.guide')}</Link>
        <Link to="/help">{t('footer.help')}</Link>
      </div>
    </div>
  );
};

export default KeyboardNeeded;
