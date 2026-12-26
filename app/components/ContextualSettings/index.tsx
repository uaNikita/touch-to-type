import { useEffect, useState } from 'react';
import classNames from 'classnames';
import { SlidersHorizontal } from 'lucide-react';

import type { ReactNode } from 'react';

import styles from './contextual-settings.module.scss';

interface ContextualSettingsProps {
  // what the panel is about, and what the button says it will open
  title: string;
  // whether this panel is the typing line's own furniture. see the attribute below
  typingChrome?: boolean;
  // told when the panel opens or closes. the keypad listens, so its hands are not drawn over the
  // very board the panel is changing
  onToggle?: (open: boolean) => void;
  children: ReactNode;
}

// the design's contextual settings: an icon at the edge of the column, beside the thing it
// changes, and the group opening in place under it. it is not a menu and not a modal — a
// setting here is about what is directly under the visitor's eyes, and taking them to another
// page to make it is what the settings pages already do.
//
// the panel is open or closed for as long as the page lasts and no longer. it is not a
// preference: what it holds is, and each of those saves itself
const ContextualSettings = ({
  title, typingChrome = false, onToggle, children,
}: ContextualSettingsProps) => {
  const [open, setOpen] = useState(false);

  const toggle = (next: boolean) => {
    setOpen(next);
    onToggle?.(next);
  };

  // Escape closes it, which is what a panel opened over something is expected to do — and here
  // it is the one thing a visitor cannot do with the keyboard otherwise: the gear reopens on
  // Enter, so tabbing back to it to shut the panel is the long way round. it is not attached
  // while the panel is closed, so it can never take an Escape meant for anything else.
  //
  // deliberately no click-outside: this panel belongs to the line being typed, and a keystroke
  // anywhere in it is typing rather than dismissal — see `useTypingLoop`
  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        onToggle?.(false);
      }
    };

    document.addEventListener('keydown', close);

    return () => document.removeEventListener('keydown', close);
  }, [open, onToggle]);

  // the typing loop reads this off `relatedTarget` when the surface is blurred, and it is what
  // holds the veil down: a visitor reaching for the settings of the very line they are typing
  // has not stopped typing, and *Click or press Enter to activate…* has nothing to tell them.
  //
  // opt-in rather than on every panel, because that argument only runs for the line's own
  // settings. the keyboard's gear is a column away, and the focus going there stops the line
  // taking keystrokes exactly as leaving for anything else does — so it has to say so. it did
  // not, and a lesson quietly stopped answering — see components/useTypingLoop
  const chrome = typingChrome ? { 'data-typing-chrome': '' } : {};

  return (
    <>
      <button
        type="button"
        {...chrome}
        className={classNames(styles.gear, { [styles.open]: open })}
        onClick={() => toggle(!open)}
        aria-expanded={open}
        aria-label={title}
        title={title}
      >
        <SlidersHorizontal />
      </button>

      {open && (
        <div {...chrome} className={styles.block}>
          {/* no close button of its own: the gear that opened the panel is right beside it
              and closes it again, and a second control for the same thing is one more piece
              of chrome over a screen that is meant to be nearly empty */}
          <span className={styles.title}>{title}</span>

          {children}
        </div>
      )}
    </>
  );
};

export default ContextualSettings;
