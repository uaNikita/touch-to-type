import styles from './arc.module.scss';

// the spinner a button wears in place of its label: a faint ring and an ink arc that lengthens
// and shortens as it turns. not the keyboard a page loads behind — at a label's size its keys are
// specks, and a submit is over before a word could be typed
const Arc = () => (
  <svg viewBox="0 0 24 24" className={styles.root} aria-hidden>
    <circle className={styles.track} cx="12" cy="12" r="9" />
    <circle className={styles.head} cx="12" cy="12" r="9" />
  </svg>
);

export default Arc;
