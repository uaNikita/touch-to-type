import type { ComponentPropsWithoutRef } from 'react';

import { capitalOf } from 'constants/learn';
import type { KeyType } from 'constants/languages/types';

interface KeyProps extends ComponentPropsWithoutRef<'span'> {
  type?: KeyType;
  char: string;
  shiftChar?: string;
  classNameShift?: string;
  // the label is an element of its own so it can be lifted apart from the cap it is printed on
  classNameLabel?: string;
}

const Key = (props: KeyProps) => {
  const {
    type,
    char,
    shiftChar,
    classNameShift,
    classNameLabel,
    children,
    ...rest
  } = props;

  // a letter's Shift is its capital, which goes without saying — unless it is not one: on QWERTZ
  // the ß key gives a question mark
  const shifted = type === 'number' || type === 'non-alphanumeric'
    || (type === 'letter' && shiftChar !== undefined && shiftChar !== capitalOf(char));

  return (
    <span {...rest}>
      <span className={classNameLabel}>
        {shifted && (
          <span className={classNameShift}>
            {shiftChar}
          </span>
        )}
        {type === 'letter' ? capitalOf(char) : char}
      </span>
      {children}
    </span>
  );
};

export default Key;
