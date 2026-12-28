import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';

import { useSelector } from 'store/react';
import Key from 'components/Key';
import ContextualSettings from 'components/ContextualSettings';
import KeypadSettings from 'components/KeypadSettings';
import { REACH_TARGET_MS, isKnown } from 'constants/learn';
import { languageOf } from 'constants/languages';

import Hands from './Hands';
import { bumpIds, homeIds } from './Hands/outline';

import styles from './keypad.module.scss';

import type { KeypadSettings as Keypad } from 'constants/defaultState';

interface KeypadProps {
  // the gear beside the board. the settings page's own preview goes without: the settings it opens
  // are the ones that page is already showing
  settings?: boolean;
  // no labels and no next key, whatever the visitor has set: the board Learn's exam is typed over
  blank?: boolean;
  // whether the visitor may have put the board away here. not in Learn, where the board
  // is what shows a new letter
  hideable?: boolean;
  // the hands on the home row though the line is not veiled, for Learn's hint about the fingers
  hands?: boolean;
}

// the four treatments, by the stored values rather than by what the settings page calls them;
// constants/defaultState says why the two differ
const designs: Record<Keypad['design'], string> = {
  classic: styles.classic,
  plain: styles.plain,
  wash: styles.wash,
  temperature: styles.temperature,
};

// how long a key the visitor already knows waits before it is lit: twice the reach it counts in
// full at, so a finger that knows the way is there long before, and one that has gone looking is
// shown. a hint that is always on is one the eyes never stop leaning on: guidance has to fade for
// what it taught to hold (Salmoni, Schmidt & Walter, 1984), and those who learned with a keyboard
// chart in view for too long were found worse for it (L. J. West, 1974)
const HINT_DELAY_MS = 2 * REACH_TARGET_MS;

const KeyPad = ({
  settings = true, blank = false, hideable = false, hands: shown = false,
}: KeypadProps) => {
  const { t } = useTranslation();

  const {
    keys,
    pressedKeys,
    pressedWrongKeys,
    idCharsToType,
    charToType,
    lastAt,
    letters,
    veiled,
    keypad,
  } = useSelector(({ main, user, learn }) => ({
    keys: main.keys,
    pressedKeys: main.pressedKeys,
    pressedWrongKeys: main.pressedWrongKeys,
    idCharsToType: main.idCharsToType,
    charToType: main.charToType,
    lastAt: main.sessionStatistic.lastAt,
    letters: learn.progress[languageOf(user.keyboard)].letters,
    veiled: main.veiled,
    keypad: user.keypad,
  }));

  // a key the visitor already knows is lit only once they have paused on it, in every mode. the
  // pause is counted from the last keystroke, a miss included, or from the character arriving,
  // whichever is later. the first render, the server's, draws no hint for a known key either.
  //
  // the reset happens while rendering, on the change itself, rather than by remembering which
  // moment the delay last ran out for: a run starts with no last keystroke, so two lessons opening
  // on the same character are the same moment, and the second would find its delay already run
  const moment = `${lastAt}:${charToType}`;
  const known = charToType !== null && isKnown(letters, charToType);
  const [waited, setWaited] = useState(false);
  const [timing, setTiming] = useState(moment);

  if (timing !== moment) {
    setTiming(moment);
    setWaited(false);
  }

  useEffect(() => {
    if (!known) {
      return undefined;
    }

    const timer = setTimeout(() => setWaited(true), HINT_DELAY_MS);

    return () => clearTimeout(timer);
  }, [moment, known]);

  const hinted = keypad.nextKey && !blank && (!known || waited);

  // opening the board's own settings veils the line too, and the hands would then sit over the
  // very keys being restyled
  const [settingsOpen, setSettingsOpen] = useState(false);
  const hands = shown || (veiled && !settingsOpen);
  // the gear stays when the board goes: it is the way back, and the panel that put the board
  // away would otherwise close under the hand that pressed it
  const hidden = hideable && keypad.board === 'learn';
  const home = homeIds(keys);
  const bumps = bumpIds(keys);

  const keysNode = !hidden && keys.map(obj => {
    const className = classNames(styles.key, {
      [styles.pressed]: pressedKeys.indexOf(obj.id) + 1,
      [styles.wrong]: pressedWrongKeys.indexOf(obj.id) + 1,
      [styles.toType]: hinted && idCharsToType.includes(obj.id),
    });

    let finger: string = obj.finger;

    if (finger === 'index') {
      finger = `${obj.hand}-${finger}`;
    }

    const keyProps = {
      className,
      'data-key': obj.id,
      // every treatment paints by the finger, so it stays on the element and the stylesheet stops
      // reading it when the colours are switched off
      'data-finger': finger,
      // Space has no hand, since either thumb reaches it, and the temperature
      // treatment leaves it on the ground
      'data-hand': obj.hand,
      // the keys under the fingertips, whose labels show through the hands, see ./Hands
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
      >
        {/* the bump a real board has under each index finger, so the screen and the hands agree
            on where home is */}
        {bumps.includes(obj.id) && <span className={styles.bump} aria-hidden="true" />}
      </Key>
    );
  });

  const board = (
    <div className={styles.column} data-tour="board">
      {!hidden && (
        <div
          className={classNames(styles.root, designs[keypad.design], {
            // hidden rather than dropped: a key with no text in it is a key of a different width,
            // and the whole board would move when the setting changed
            [styles.unlabelled]: !keypad.labels || blank,
            [styles.noFingers]: !keypad.fingerColours,
            [styles.handsOn]: hands,
          })}
        >
          {keysNode}

          {hands && <Hands />}
        </div>
      )}
    </div>
  );

  if (!settings) {
    return board;
  }

  return (
    <div className={styles.geared}>
      <ContextualSettings title={t('surface.keypadSettings')} onToggle={setSettingsOpen}>
        <KeypadSettings />
      </ContextualSettings>

      {board}
    </div>
  );
};

export default KeyPad;
