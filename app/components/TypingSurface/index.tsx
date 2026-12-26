import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useActions } from 'store/react';
import useTypingLoop from 'components/useTypingLoop';

import type { ReactNode } from 'react';
import type { Notice } from 'components/useTypingLoop';

import styles from './typing-surface.module.scss';

interface TypingSurfaceProps {
  // what a keystroke means in this mode. giving it is what makes the box a typing surface at
  // all: without one it is a drawing of one — the line on the options page's preview
  onType?: (character: string) => void;
  // whether it takes keystrokes yet. a race is on screen for the whole countdown with nothing
  // to type into it
  enabled?: boolean;
  // what a screen reader calls the box
  label?: string;
  // what to do with time the box was not listening for. a mode with a run clock of its own
  // passes the handler that moves both it and the session's — see `useTypingLoop`
  onAway?: (ms: number) => void;
  // something to read on the veil above how to come back. a visitor who has stepped away from
  // the line is the one with time to read it
  veilNote?: ReactNode;
  className?: string;
  children: ReactNode;
}

// the box a mode is typed into, and the one place the focus rule is drawn: keystrokes are
// typing only while this holds focus, and while it does not it says so over whatever it
// contains. `components/TypingText` is the only box wearing it now that the flying-words game
// is gone — its play area was the other, and was the reason this is a component rather than
// markup inside the line.
//
// the click that focuses it is the browser's own: a `tabIndex` element takes focus on
// mousedown, so there is nothing here to keep in step with the Enter the loop listens for
const TypingSurface = ({
  onType, enabled = true, label = 'Typing area', onAway, veilNote, className, children,
}: TypingSurfaceProps) => {
  const { t } = useTranslation();

  const { surfaceProps, veiled, notice } = useTypingLoop(onType, { enabled, label, onAway });
  const { setVeiled } = useActions();

  const describe = (said: Notice) => {
    if (said.kind === 'capsLock') {
      return t('surface.capsLock');
    }

    const { character } = said;

    return said.side === 'left'
      ? t('surface.leftShift', { character })
      : t('surface.rightShift', { character });
  };

  // the keypad puts the hands on the home row while the veil is up, and it is a sibling of this
  // box rather than inside it. the cleanup is what takes them away again, on unveiling or on
  // leaving the page
  useEffect(() => {
    if (!veiled) {
      return undefined;
    }

    setVeiled(true);

    return () => setVeiled(false);
  }, [veiled, setVeiled]);

  return (
    <div {...surfaceProps} className={className}>
      {children}

      {/* why the line just turned a keystroke away. the region is there before anything is said
          in it, which is what gets a screen reader to read out what is said later */}
      {onType && (
        <span className={styles.notice} role="status">
          {notice && describe(notice)}
        </span>
      )}

      {/* over the thing it is about rather than beside it: that is where the visitor is looking
          when nothing they type appears. the click and the Enter that focus it back belong to
          the loop rather than to this, so a surface is no less recoverable while it is up.

          every mode draws it, Race included. it was Race's one exception, on the grounds that
          the lanes above the line are still running and a panel over the text hides them — but
          the thing being hidden was a line that had quietly stopped taking keystrokes, which is
          worse than knowing about it late */}
      {veiled && (
        <span className={styles.veil}>
          <span className={styles.panel}>
            {veilNote && <span className={styles.note}>{veilNote}</span>}
            <span>{t('surface.veil')}</span>
          </span>
        </span>
      )}
    </div>
  );
};

export default TypingSurface;
