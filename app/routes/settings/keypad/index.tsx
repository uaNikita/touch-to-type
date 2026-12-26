import Keypad from 'components/Keypad';
import KeypadSettings from 'components/KeypadSettings';

import styles from '../settings.module.scss';

// the same group the gear beside the board opens. the board under it is the real component
// reading the real store, so a treatment is seen on the layout being typed rather than on a
// mock of one
const KeypadOptions = () => (
  <>
    <KeypadSettings />

    <div className={styles.preview}>
      <Keypad settings={false} />
    </div>
  </>
);

export default KeypadOptions;
