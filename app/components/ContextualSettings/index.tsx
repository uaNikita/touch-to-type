import { useState } from 'react';
import classNames from 'classnames';
import { SlidersHorizontal } from 'lucide-react';

import type { ReactNode } from 'react';

import styles from './contextual-settings.module.scss';

interface ContextualSettingsProps {
  // what the panel is about, and what the button says it will open
  title: string;
  children: ReactNode;
}

// the design's contextual settings: an icon at the edge of the column, beside the thing it
// changes, and the group opening in place under it. it is not a menu and not a modal — a
// setting here is about what is directly under the visitor's eyes, and taking them to another
// page to make it is what the options pages already do.
//
// the panel is open or closed for as long as the page lasts and no longer. it is not a
// preference: what it holds is, and each of those saves itself
const ContextualSettings = ({ title, children }: ContextualSettingsProps) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* the attribute is for the typing loop: this panel sits beside a surface rather than
          inside it, so opening it blurs the line. a visitor reaching for the settings of the
          thing they are typing has not stopped typing, and the veil has nothing to tell them —
          see components/useTypingLoop */}
      <button
        type="button"
        data-typing-chrome=""
        className={classNames(styles.gear, { [styles.open]: open })}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={title}
        title={title}
      >
        <SlidersHorizontal />
      </button>

      {open && (
        <div data-typing-chrome="" className={styles.block}>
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
