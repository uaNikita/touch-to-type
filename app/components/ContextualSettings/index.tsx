import { useEffect, useState } from 'react';
import classNames from 'classnames';
import { SlidersHorizontal } from 'lucide-react';

import type { ReactNode } from 'react';

import styles from './contextual-settings.module.scss';

interface ContextualSettingsProps {
  // what the panel is about, and what the button says it will open
  title: string;
  // whether this panel is the typing line's own furniture, see `chrome` below
  typingChrome?: boolean;
  // the keypad listens, so its hands are not drawn over the very board the panel is changing
  onToggle?: (open: boolean) => void;
  children: ReactNode;
}

// an icon at the edge of the column, beside the thing it changes, and the settings opening
// in place under it. not a menu and not a modal: a setting here is about what is directly
// under the visitor's eyes.
//
// whether the panel is open is not a preference: what it holds is, and each of those saves itself
const ContextualSettings = ({
  title, typingChrome = false, onToggle, children,
}: ContextualSettingsProps) => {
  const [open, setOpen] = useState(false);

  const toggle = (next: boolean) => {
    setOpen(next);
    onToggle?.(next);
  };

  // Escape closes it: the gear reopens on Enter, so tabbing back to it is the long way round. not
  // attached while the panel is closed, so it can never take an Escape meant for anything else.
  //
  // deliberately no click-outside: the line's panel belongs to the line being typed, and a
  // keystroke anywhere in it is typing rather than dismissal, see `useTypingLoop`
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

  // the typing loop reads this off `relatedTarget` when the surface is blurred, and holds the veil
  // down: a visitor reaching for the settings of the line they are typing has not stopped typing.
  //
  // opt-in, because that only holds for the line's own settings. the keyboard's gear is a column
  // away, and the focus going there stops the line taking keystrokes like leaving for anything
  // else, which the veil has to say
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
          {/* no close button of its own: the gear that opened the panel is right beside it and
              closes it again */}
          <span className={styles.title}>{title}</span>

          {children}
        </div>
      )}
    </>
  );
};

export default ContextualSettings;
