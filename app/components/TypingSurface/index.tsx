import useTypingLoop from 'components/useTypingLoop';

import type { ReactNode, RefObject } from 'react';

import styles from './typing-surface.module.scss';

interface TypingSurfaceProps {
  // the element itself, for a caller that has to measure it — Game places its falling words
  // against the area's box. it goes through the loop, which holds the only ref this element has
  ref?: RefObject<HTMLDivElement | null>;
  // what a keystroke means in this mode. giving it is what makes the box a typing surface at
  // all: without one it is a drawing of one — the line on the options page's preview
  onType?: (character: string) => void;
  // whether it takes keystrokes yet. Game before Start and Race before the countdown ends are
  // both on screen with nothing to type into them
  enabled?: boolean;
  // what a screen reader calls the box
  label?: string;
  className?: string;
  children: ReactNode;
}

// the box a mode is typed into, and the one place the focus rule is drawn: keystrokes are
// typing only while this holds focus, and while it does not it says so over whatever it
// contains. two very different boxes wear it — the line in Learn, Practice and Race, and the
// play area in Game — which is the whole reason it is a component rather than markup in one of
// them.
//
// the click that focuses it is the browser's own: a `tabIndex` element takes focus on
// mousedown, so there is nothing here to keep in step with the Enter the loop listens for
const TypingSurface = ({
  ref, onType, enabled = true, label = 'Typing area', className, children,
}: TypingSurfaceProps) => {
  const { surfaceProps, veiled } = useTypingLoop(onType, { enabled, label, ref });

  return (
    <div {...surfaceProps} className={className}>
      {children}

      {/* over the thing it is about rather than beside it: that is where the visitor is
          looking when nothing they type appears */}
      {veiled && <span className={styles.veil}>Click or press Enter to activate…</span>}
    </div>
  );
};

export default TypingSurface;
