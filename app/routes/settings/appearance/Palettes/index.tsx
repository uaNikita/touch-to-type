import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import { useFigures } from 'components/Metrics/hints';
import { radioKeyDown, tabIndexOf } from 'components/Segmented/radioGroup';

import styles from './palettes.module.scss';

interface PalettesProps<T extends string> {
  kind: 'light' | 'dark';
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  // what the group is, for anyone not seeing the title beside it
  name: string;
}

// the two rows of a board a swatch draws, as the finger each key is under — the numbering is
// the tokens' own (`--tt-fing-1…5`: left index, right index, middle, ring, pinky). the letters
// are left off, so the drawing is the same whichever layout the visitor types on
const TOP_ROW = [5, 4, 3, 1, 1, 2, 2, 3, 4, 5];
const HOME_ROW = [5, 4, 3, 1, 1, 2, 2, 3, 4];

// the key the line is waiting on and a neighbour struck by mistake, both on the top row
const NEXT = 7;
const WRONG = 8;

// how much of the sample line has been typed when the caret reaches it
const TYPED = 6;

// the speed on the readout, in the unit every run is kept in
const WPM = 64;

const keys = (fingers: number[], row: 'top' | 'home') => fingers.map((finger, index) => (
  <span
    key={index}
    className={classNames(styles.key, {
      [styles.next]: row === 'top' && index === NEXT,
      [styles.wrong]: row === 'top' && index === WRONG,
    })}
    data-finger={finger}
  />
));

// the palettes one theme can wear, each drawn in itself. a swatch carries the same two
// attributes <html> does, and the stylesheet answers them on any element — so everything in it
// is the palette's real tokens rather than a copy of them here, and a dark palette can be seen
// while the page is light.
//
// what it draws is the app in miniature, top to bottom as the page is: the header with its
// section underlined and the theme switch, a run's readout with one figure up and one down, the
// line with the caret in it, and two rows of the board with the next key lit and a typo. between
// them that is every colour of a palette the page draws with.
//
// it is Segmented's pattern — a radio group of buttons rather than of inputs — for the same
// reason: a setting that applies as it is pressed, with nothing to submit
const Palettes = <T extends string>({
  kind, options, value, onChange, name,
}: PalettesProps<T>) => {
  const { t } = useTranslation();
  const { unit, speed } = useFigures();
  const line = t('options.palette.sample.line');
  const values = options.map(option => option.value);
  const onRadioKey = radioKeyDown(values, onChange);

  const scene = (
    <>
      <span className={styles.bar}>
        <span className={styles.logo} />
        <span className={styles.section}>{t('nav.learn')}</span>
        <span>{t('nav.practice')}</span>

        <span className={styles.toggle}>
          <span />
          <span className={styles.raised} />
          <span />
        </span>
      </span>

      <span className={styles.readout}>
        <span className={styles.figure}>
          {speed(WPM)}
          <span className={styles.unit}>{t(`units.${unit}`)}</span>
          <span className={styles.chrome}>↑ 3</span>
        </span>

        <span className={styles.figure}>
          97%
          <span className={styles.error}>↓ 1</span>
        </span>
      </span>

      <span className={styles.line}>
        <span className={styles.typed}>{line.slice(0, TYPED)}</span>
        <span className={styles.caret}>{line[TYPED]}</span>
        {line.slice(TYPED + 1)}
      </span>

      <span className={styles.board}>
        <span className={styles.row}>{keys(TOP_ROW, 'top')}</span>
        <span className={classNames(styles.row, styles.home)}>{keys(HOME_ROW, 'home')}</span>
      </span>
    </>
  );

  return (
    <span
      className={styles.root}
      role="radiogroup"
      aria-label={name}
    >
      {options.map(({ value: option, label }, index) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === value}
          tabIndex={tabIndexOf(values, value, index)}
          onKeyDown={onRadioKey}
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
              {scene}
            </span>
          </span>

          <span className={styles.name}>{label}</span>
        </button>
      ))}
    </span>
  );
};

export default Palettes;
