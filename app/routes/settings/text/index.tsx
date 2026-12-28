import { useTranslation } from 'react-i18next';

import LineSettings from 'components/LineSettings';
import TypingText from 'components/TypingText';

import styles from '../settings.module.scss';

// the same group the gear beside the line opens: that one is for a setting made while typing, and
// this for one made before starting.
//
// the preview is a pangram in the reader's language, so every letter is on show
// in the face being chosen
const TextOptions = () => {
  const { t } = useTranslation();
  const sample = t('options.sample');

  return (
    <>
      <LineSettings />

      <div className={styles.preview}>
        <TypingText typed={sample.slice(0, 20)} rest={sample.slice(20)} settings={false} />
      </div>
    </>
  );
};

export default TextOptions;
