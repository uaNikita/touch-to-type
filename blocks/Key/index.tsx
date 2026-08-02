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
    let className = 'keyboard__shift-key';

    if (classNameShift) {
      className = classNameShift;
    }

    return (
      <span {...rest}>
        <span className={className}>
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
