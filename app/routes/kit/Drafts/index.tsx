import { useId, useState } from 'react';
import type { KeyboardEvent } from 'react';
import classNames from 'classnames';
import { ChevronDown } from 'lucide-react';

import styles from './drafts.module.scss';

// a control the app does not have yet, drawn in its own vocabulary to see whether it belongs
// in it: nothing outside this page uses it, and it is not a component anyone may import. it
// earns a place in a list too long to scroll, which the app does not have either.
//
// the ARIA 1.2 combobox: a text field that filters a list under it. the focus stays in the field
// and the list's current option is pointed at through aria-activedescendant, so typing and the
// arrows work at once
const Combobox = ({ label, options }: { label: string; options: string[] }) => {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const matches = options.filter(option => option.toLowerCase().includes(query.toLowerCase()));
  const shown = open && matches.length > 0;

  const choose = (option: string) => {
    setQuery(option);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;

      setOpen(true);
      setActive(current => (open ? (current + step + matches.length) % matches.length : 0));
    }
    else if (e.key === 'Enter' && shown) {
      e.preventDefault();
      choose(matches[active]);
    }
    else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className={styles.combobox}>
      <label className={styles.legend} htmlFor={`${id}-input`}>{label}</label>
      <div className={styles.comboField}>
        <input
          id={`${id}-input`}
          className={styles.comboInput}
          role="combobox"
          aria-expanded={shown}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={shown ? `${id}-${active}` : undefined}
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          autoComplete="off"
        />
        <ChevronDown className={styles.chevron} aria-hidden />

        {shown && (
          <ul id={`${id}-list`} role="listbox" className={styles.list}>
            {matches.map((option, index) => (
              // the press is taken on mousedown so the field's blur does not close the list first
              <li
                key={option}
                id={`${id}-${index}`}
                role="option"
                aria-selected={index === active}
                className={classNames(styles.option, { [styles.current]: index === active })}
                onMouseDown={e => {
                  e.preventDefault();
                  choose(option);
                }}
                onMouseEnter={() => setActive(index)}
              >
                {option}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default Combobox;
