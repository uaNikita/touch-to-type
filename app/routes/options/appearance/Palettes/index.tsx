import classNames from 'classnames';

import styles from './palettes.module.scss';

interface PalettesProps<T extends string> {
  kind: 'light' | 'dark';
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  // what the group is, for anyone not seeing the title beside it
  name: string;
}

// the palettes one theme can wear, each drawn in itself. a swatch carries the same two
// attributes <html> does, and the stylesheet answers them on any element — so the ground, the
// caret and the next key in it are the palette's real tokens rather than a copy of them here,
// and a dark palette can be seen while the page is light.
//
// it is Segmented's pattern rather than a radio group — buttons with aria-pressed — for the same
// reason: a setting that applies as it is pressed, with nothing to submit
const Palettes = <T extends string>({
  kind, options, value, onChange, name,
}: PalettesProps<T>) => (
  <span className={styles.root} role="group" aria-label={name}>
    {options.map(({ value: option, label }) => (
      <button
        key={option}
        type="button"
        aria-pressed={option === value}
        className={classNames(styles.option, { [styles.active]: option === value })}
        onClick={() => onChange(option)}
      >
        <span className={styles.frame}>
          <span
            className={styles.swatch}
            data-theme={kind}
            data-light-palette={kind === 'light' ? option : undefined}
            data-dark-palette={kind === 'dark' ? option : undefined}
            aria-hidden
          >
            <span className={styles.word}>
              <span className={styles.typed}>ty</span>
              <span className={styles.caret}>p</span>
              e
            </span>

            <span className={styles.keys}>
              <span className={styles.key} />
              <span className={classNames(styles.key, styles.next)} />
              <span className={styles.key} />
            </span>
          </span>
        </span>

        <span className={styles.name}>{label}</span>
      </button>
    ))}
  </span>
);

export default Palettes;
