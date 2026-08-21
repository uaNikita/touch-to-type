import useTypingLoop from 'components/useTypingLoop';

import type { ReactNode } from 'react';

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
  // whether losing the focus is worth saying out loud. it is in a lesson, where nothing is
  // happening that the message could get in the way of — and it is not in a race, where the
  // lanes beside the line are still moving and a panel over the text hides the one thing the
  // visitor came back to look at. see the veil below
  veil?: boolean;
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
  onType, enabled = true, label = 'Typing area', veil = true, className, children,
}: TypingSurfaceProps) => {
  const { surfaceProps, veiled } = useTypingLoop(onType, { enabled, label });

  return (
    <div {...surfaceProps} className={className}>
      {children}

      {/* over the thing it is about rather than beside it: that is where the visitor is looking
          when nothing they type appears. everything else about being idle stays either way —
          the click and the Enter that focus it back are the loop's, not the veil's */}
      {veil && veiled && <span className={styles.veil}>Click or press Enter to activate…</span>}
    </div>
  );
};

export default TypingSurface;
