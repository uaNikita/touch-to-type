import classNames from 'classnames';

import { useSelector } from 'store/react';
import Key from 'components/Key';

const KeyPad = () => {
  const {
    keys,
    pressedKeys,
    pressedWrongKeys,
    idCharsToType,
  } = useSelector(({ main }) => ({
    keys: main.keys,
    pressedKeys: main.pressedKeys,
    pressedWrongKeys: main.pressedWrongKeys,
    idCharsToType: main.idCharsToType,
  }));

  const keysNode = keys.map(obj => {
    const className = classNames('keypad__key', {
      keypad__pressed: pressedKeys.indexOf(obj.id) + 1,
      keypad__wrong: pressedWrongKeys.indexOf(obj.id) + 1,
      'keypad__to-type': idCharsToType.indexOf(obj.id) + 1,
    });

    let finger: string = obj.finger;

    if (finger === 'index') {
      finger = `${obj.hand}-${finger}`;
    }

    const keyProps = {
      className,
      'data-key': obj.id,
      'data-finger': finger,
    };

    return (
      <Key
        key={obj.id}
        type={obj.type}
        char={obj.key}
        shiftChar={obj.shiftKey}
        classNameShift="keypad__shift"
        {...keyProps}
      />
    );
  });

  return (
    <div className="keypad">
      {keysNode}
    </div>
  );
};

export default KeyPad;
