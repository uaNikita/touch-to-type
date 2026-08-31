import _ from 'lodash';

import { useActions, useLearnActions, useSelector } from 'store/react';
import Segmented from 'components/Segmented';
import Setting from 'components/Setting';
import Grid from 'components/Setting/Grid';

import { keyboards } from 'constants/languages';

import type { KeypadSettings as Keypad } from 'constants/defaultState';
import type { KeyboardName } from 'constants/languages/types';

// the layouts the app ships, in the order they are declared. there are three and there is no
// reason to expect many more, so they are offered the way every other choice here is rather
// than through a select
const layouts = keyboards.map(({ name }) => ({ value: name, label: _.lowerCase(name) }));

// the keyboard, and everything about it that is the visitor's to decide: which keys exist and
// how much the drawing of them gives away. the layout used to be a page of its own, which put
// two halves of one question in two places — and left the gear beside the board unable to
// answer either half of it
const KeypadSettings = () => {
  const { keyboard, keypad } = useSelector(({ user }) => ({
    keyboard: user.keyboard,
    keypad: user.keypad,
  }));

  const { processSetUserSettings, getKeysFromKeyboard } = useActions();

  const { startNewLesson } = useLearnActions();

  const set = (settings: Partial<Keypad>) => processSetUserSettings({ keypad: settings });

  // the keys the whole app draws and types against come from the layout, and the learn mode's
  // lesson is spelled out of the language behind it — so changing this reaches further than
  // any other setting on the page
  const setKeyboard = (name: KeyboardName) => {
    processSetUserSettings({ keyboard: name });

    getKeysFromKeyboard();

    startNewLesson();
  };

  return (
    <Grid>
      <Setting
        title="Layout"
        hint="Which keys exist, and where. The learn mode draws its words from the language
              behind the layout, so a lesson follows this too."
      >
        <Segmented
          name="Layout"
          value={keyboard}
          onChange={setKeyboard}
          options={layouts}
        />
      </Setting>

      <Setting
        title="Design"
        hint="Classic is the keyboard this app has always drawn. The other three are the
              design's: a letter on its finger's rule, one hue per finger, or a warm left hand
              and a cool right one."
      >
        <Segmented
          name="Design"
          value={keypad.design}
          onChange={design => set({ design })}
          options={[
            { value: 'classic', label: 'Classic' },
            { value: 'plain', label: 'Typeplate' },
            { value: 'wash', label: 'Finger pairs' },
            { value: 'temperature', label: 'Warm and cool' },
          ]}
        />
      </Setting>

      <Setting
        title="Letters"
        hint="Hide them once your fingers know where the keys are."
      >
        <Segmented
          name="Letters"
          value={keypad.labels}
          onChange={labels => set({ labels })}
          options={[
            { value: true, label: 'Show' },
            { value: false, label: 'Hide' },
          ]}
        />
      </Setting>

      <Setting
        title="Finger colours"
        hint="Each key shaded by the finger that reaches it."
      >
        <Segmented
          name="Finger colours"
          value={keypad.fingerColours}
          onChange={fingerColours => set({ fingerColours })}
          options={[
            { value: true, label: 'Show' },
            { value: false, label: 'Hide' },
          ]}
        />
      </Setting>

      <Setting
        title="Next key"
        hint="The key the line is waiting for, lit before it is pressed."
      >
        <Segmented
          name="Next key"
          value={keypad.nextKey}
          onChange={nextKey => set({ nextKey })}
          options={[
            { value: true, label: 'Highlight' },
            { value: false, label: 'Off' },
          ]}
        />
      </Setting>

      <Setting
        title="Keystroke sound"
        hint="A short click on every correct character."
      >
        <Segmented
          name="Keystroke sound"
          value={keypad.sound}
          onChange={sound => set({ sound })}
          options={[
            { value: false, label: 'Off' },
            { value: true, label: 'On' },
          ]}
        />
      </Setting>
    </Grid>
  );
};

export default KeypadSettings;
