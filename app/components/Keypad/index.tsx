import { useState } from 'react';
import classNames from 'classnames';

import { useSelector } from 'store/react';
import Key from 'components/Key';
import ContextualSettings from 'components/ContextualSettings';
import KeypadSettings from 'components/KeypadSettings';

import Hands from './Hands';
import { homeIds } from './Hands/outline';

import styles from './keypad.module.scss';

import type { KeypadSettings as Keypad } from 'constants/defaultState';

interface KeypadProps {
  // the gear beside the board. the options page's own preview is the one place it is not
  // wanted: the settings it opens are the ones that page is already showing
  settings?: boolean;
}

// the four treatments, and the reason each is a class rather than a value read in javascript:
// what a key looks like is the stylesheet's business. the keys here are the stored values rather
// than what the settings page calls them — `wash` is *Flat keys* and the one a visitor starts on,
// `classic` is *Keycaps*, `plain` is *Underlines* — see constants/defaultState for why they differ
const designs: Record<Keypad['design'], string> = {
  classic: styles.classic,
  plain: styles.plain,
  wash: styles.wash,
  temperature: styles.temperature,
};

const KeyPad = ({ settings = true }: KeypadProps) => {
  const {
    keys,
    pressedKeys,
    pressedWrongKeys,
    idCharsToType,
    veiled,
    keypad,
  } = useSelector(({ main, user }) => ({
    keys: main.keys,
    pressedKeys: main.pressedKeys,
    pressedWrongKeys: main.pressedWrongKeys,
    idCharsToType: main.idCharsToType,
    veiled: main.veiled,
    keypad: user.keypad,
  }));

  // opening the board's own settings veils the line too, and the hands would then sit over the
  // very keys being restyled
  const [settingsOpen, setSettingsOpen] = useState(false);
  const hands = veiled && !settingsOpen;
  const home = homeIds(keys);

  const keysNode = keys.map(obj => {
    const className = classNames(styles.key, {
      [styles.pressed]: pressedKeys.indexOf(obj.id) + 1,
      [styles.wrong]: pressedWrongKeys.indexOf(obj.id) + 1,
      [styles.toType]: keypad.nextKey && idCharsToType.indexOf(obj.id) + 1,
    });

    let finger: string = obj.finger;

    if (finger === 'index') {
      finger = `${obj.hand}-${finger}`;
    }

    const keyProps = {
      className,
      'data-key': obj.id,
      // the finger is what every treatment paints by, so it stays on the element and the
      // stylesheet is what stops reading it when the colours are switched off
      'data-finger': finger,
      // Space has no hand — either thumb reaches it — and the temperature treatment leaves it
      // on the ground for exactly that reason
      'data-hand': obj.hand,
      // the keys under the fingertips, whose labels show through the hands — see ./Hands
      'data-home': home.includes(obj.id) || undefined,
    };

    return (
      <Key
        key={obj.id}
        type={obj.type}
        char={obj.key}
        shiftChar={obj.shiftKey}
        classNameShift={styles.shift}
        classNameLabel={styles.label}
        {...keyProps}
      />
    );
  });

  return (
    <div className={styles.column}>
      {settings && (
        <ContextualSettings title="Keyboard hints" onToggle={setSettingsOpen}>
          <KeypadSettings />
        </ContextualSettings>
      )}

      <div
        className={classNames(styles.root, designs[keypad.design], {
          // the labels are hidden rather than dropped: a key with no text in it is a key of
          // a different width, and the whole board would reflow when the setting changed
          [styles.unlabelled]: !keypad.labels,
          [styles.noFingers]: !keypad.fingerColours,
          [styles.handsOn]: hands,
        })}
      >
        {keysNode}

        {hands && <Hands />}
      </div>
    </div>
  );
};

export default KeyPad;
