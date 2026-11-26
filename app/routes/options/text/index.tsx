import LineSettings from 'components/LineSettings';
import TypingText from 'components/TypingText';

import styles from '../options.module.scss';

const sample = 'the quick brown fox jumps over the lazy dog';

// the same group the gear beside the line opens, on a page of its own. both are wanted: the
// gear is for a setting made while typing, and this is for one made before starting
const TextOptions = () => (
  <>
    <LineSettings />

    <div className={styles.preview}>
      <TypingText typed={sample.slice(0, 20)} rest={sample.slice(20)} settings={false} />
    </div>
  </>
);

export default TextOptions;
