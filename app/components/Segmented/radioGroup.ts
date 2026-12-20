import type { KeyboardEvent } from 'react';

// a row of buttons where one is chosen is a radio group, and is announced as one: role
// radiogroup around buttons with role radio and aria-checked. it was buttons with aria-pressed,
// which a screen reader reads as so many independent toggles — nothing said that pressing one
// lets go of the other. what a radio group also owes the keyboard is below: Tab enters it once,
// on the chosen option, and the arrows move the choice. the drawing does not change at all

const STEP: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

// only the chosen option is in the tab order, or the first when none of them is — otherwise
// Tab would stop on every option of every group on a settings page
export const tabIndexOf = <T>(values: T[], value: T, index: number) => (
  values[index] === value || (!values.includes(value) && index === 0) ? 0 : -1
);

// the arrows move to the neighbouring option and choose it, wrapping at the ends, and Home and
// End go to the ends — the radio group's own keys. it is handed to every option rather than to
// the group, which is not focusable itself, and the options are found in the dom rather than
// through refs, since they are rendered from `values` in the same order
export const radioKeyDown = <T>(values: T[], onChange: (value: T) => void) => (
  (e: KeyboardEvent<HTMLElement>) => {
    const group = e.currentTarget.closest('[role="radiogroup"]');
    const radios = [...group?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []];
    const current = radios.indexOf(e.currentTarget);

    if (current === -1) {
      return;
    }

    let next;

    if (e.key in STEP) {
      next = (current + STEP[e.key] + radios.length) % radios.length;
    }
    else if (e.key === 'Home') {
      next = 0;
    }
    else if (e.key === 'End') {
      next = radios.length - 1;
    }
    else {
      return;
    }

    // the arrows would otherwise scroll the page as well
    e.preventDefault();

    if (next !== current) {
      radios[next].focus();
      onChange(values[next]);
    }
  }
);
