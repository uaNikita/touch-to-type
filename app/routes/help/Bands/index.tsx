import styles from './bands.module.scss';

// a figure's rough scale as a track rather than a sentence, so it can be taken in at a glance.
// the cut-offs are typists' common rules of thumb rather than anything the app grades by —
// nothing on a typing screen colours a figure by them
interface BandsProps {
  low: string;
  high: string;
  unit?: string;
}

const Bands = ({ low, high, unit = '' }: BandsProps) => (
  <figure className={styles.bands}>
    {/* the marks are for the eye; a screen reader gets each step's range inside the step */}
    <div className={styles.ticks} aria-hidden="true">
      <span className={styles.tick}>{low}{unit}</span>
      <span className={styles.tick}>{high}{unit}</span>
    </div>
    <ol className={styles.track}>
      <li className={`${styles.segment} ${styles.work}`}>
        worth working on<span className={styles.range}>: under {low}{unit}</span>
      </li>
      <li className={`${styles.segment} ${styles.good}`}>
        good<span className={styles.range}>: {low}–{high}{unit}</span>
      </li>
      <li className={`${styles.segment} ${styles.excellent}`}>
        excellent<span className={styles.range}>: {high}{unit} and above</span>
      </li>
    </ol>
  </figure>
);

export default Bands;
