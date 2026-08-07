import type { ComponentPropsWithoutRef } from 'react';

import type { KeyType } from 'constants/languages/types';

interface KeyProps extends ComponentPropsWithoutRef<'span'> {
  type?: KeyType;
  char: string;
  shiftChar?: string;
  classNameShift?: string;
}

const Key = (props: KeyProps) => {
  const {
    type,
    char,
    shiftChar,
    classNameShift,
    ...rest
  } = props;

  if (type === 'number' || type === 'non-alphanumeric') {
    return (
      <span {...rest}>
        <span className={classNameShift}>
          {shiftChar}
        </span>
        {char}
      </span>
    );
  }
  if (type === 'letter') {
    return (
      <span {...rest}>
        {char.toUpperCase()}
      </span>
    );
  }

  return (
    <span {...rest}>
      {char}
    </span>
  );
};

export default Key;
