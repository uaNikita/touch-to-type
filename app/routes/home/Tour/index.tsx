import {
  useEffect, useId, useLayoutEffect, useRef, useState,
} from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import type { CSSProperties } from 'react';

import Button from 'components/Button';
import { bumpIds } from 'components/Keypad/Hands/outline';
import { MASTERY_THRESHOLD, capitalOf } from 'constants/learn';
import { useSelector } from 'store/react';

import type { Stop } from './useTour';

import styles from './tour.module.scss';

interface TourProps {
  stop: Stop;
  step: number;
  total: number;
  last: boolean;
  onNext: () => void;
  onSkip: () => void;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

// what each hint lights up. the gear is found by the mark the typing loop knows it by
const TARGETS: Record<Stop, string> = {
  line: '[data-tour="line"]',
  board: '[data-tour="board"]',
  figures: '[data-tour="figures"]',
  letters: '[data-tour="letters"]',
  gear: 'button[data-typing-chrome]',
};

// the air between what is lit and the edge of the light, and between the light and the card
const PAD = 10;
const GAP = 14;

// brings the light and its card into the window together. worked out from where they are going
// rather than read off them, since both are still on their way there
const reveal = (origin: number, box: Box, card: number, above: boolean) => {
  const top = origin + box.top - (above ? card + GAP : 0) - GAP;
  const bottom = origin + box.top + box.height + (above ? 0 : card + GAP) + GAP;
  const over = bottom - window.innerHeight;

  if (top >= 0 && over <= 0) {
    return;
  }

  window.scrollBy({
    top: top < 0 ? top : Math.min(over, top),
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
};

// one hint at a time: the page dims, what the hint is about stays lit, and the light slides to
// the next one. it is laid out in the page rather than in the window, so scrolling needs nothing
// measured again.
//
// the card is marked as the line's own furniture, as the settings beside it are, and that is what
// lets the first character typed go straight into the lesson — see components/useTypingLoop
const Tour = ({
  stop, step, total, last, onNext, onSkip,
}: TourProps) => {
  const { t } = useTranslation();
  const keys = useSelector(({ main }) => main.keys);

  const text = useId();
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box | null>(null);

  // the board fills the bottom of the window, so its card has room only over it
  const above = stop === 'board';

  useLayoutEffect(() => {
    const measure = () => {
      const target = document.querySelector(TARGETS[stop])?.getBoundingClientRect();
      const origin = root.current?.getBoundingClientRect();

      if (target && origin) {
        setBox({
          left: target.left - origin.left - PAD,
          top: target.top - origin.top - PAD,
          width: target.width + 2 * PAD,
          height: target.height + 2 * PAD,
        });
      }
    };

    measure();

    window.addEventListener('resize', measure);

    // the first measurement can be of the fallback face
    document.fonts?.ready.then(measure).catch(() => {});

    return () => window.removeEventListener('resize', measure);
  }, [stop]);

  useEffect(() => {
    if (box && root.current && card.current) {
      reveal(root.current.getBoundingClientRect().top, box, card.current.offsetHeight, above);
    }
  }, [box, above]);

  // the focus goes to the card and back to the line after it. the card rather than its button: the
  // second part comes up under hands still typing, and the next Space would press the button
  const placed = box !== null;

  useEffect(() => {
    if (!placed) {
      return undefined;
    }

    const line = document.activeElement as HTMLElement | null;

    card.current?.focus({ preventScroll: true });

    return () => line?.focus({ preventScroll: true });
  }, [placed]);

  // Enter walks the hints wherever the focus is, short of a button or a link it would press. caught
  // on the way down, because the typing loop has a use of its own for it: the way back to the line
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSkip();

        return;
      }

      if (e.target instanceof Element && e.target.closest('a, button')) {
        return;
      }

      // would scroll the page. the line still hears it, if it is the line that has the focus
      if (e.key === ' ') {
        e.preventDefault();
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();

        // held down, it would run through them all
        if (!e.repeat) {
          onNext();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown, true);

    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [onNext, onSkip]);

  // the two keys a real board marks, by the names this layout gives them
  const [left, right] = bumpIds(keys).map(id => (
    capitalOf(keys.find(key => key.id === id)?.key ?? '')
  ));

  // the stylesheet decides how far along the card may go, so the place is handed to it as is
  const placeOf = ({ left: x, top, height }: Box) => ({
    '--left': `${x}px`,
    top: above ? top - GAP : top + height + GAP,
  }) as CSSProperties;

  return (
    // a press of the mouse leaves the focus where it is, on the card's own buttons too
    <div
      ref={root}
      role="presentation"
      className={styles.root}
      onMouseDown={e => e.preventDefault()}
    >
      {/* takes the presses meant for the page under it */}
      <div className={styles.page} aria-hidden="true" />

      {box && (
        <>
          <div className={styles.light} style={box} />

          <div
            ref={card}
            role="dialog"
            tabIndex={-1}
            aria-label={t('tour.label')}
            aria-describedby={text}
            data-typing-chrome=""
            className={classNames(styles.card, { [styles.above]: above })}
            style={placeOf(box)}
          >
            <p id={text} className={styles.text} aria-live="polite">
              {t(`tour.stops.${stop}`, { left, right, threshold: MASTERY_THRESHOLD })}
            </p>

            <div className={styles.actions}>
              <span className={styles.count}>{t('tour.count', { step, total })}</span>

              {!last && (
                <button type="button" className="link" onClick={onSkip}>{t('tour.skip')}</button>
              )}

              <Button onClick={onNext}>
                {step === total ? t('tour.type') : t('tour.next')}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Tour;
