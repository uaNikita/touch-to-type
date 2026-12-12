import { useTranslation } from 'react-i18next';

import { useActions, useAppActions, useSelector } from 'store/react';
import Segmented from 'components/Segmented';
import Setting from 'components/Setting';
import Grid from 'components/Setting/Grid';

import { keyboards } from 'constants/languages';

import type { KeypadSettings as Keypad } from 'constants/defaultState';

// the layouts the app ships, in the order they are declared. there are three and there is no
// reason to expect many more, so they are offered the way every other choice here is rather
// than through a select

// the keyboard, and everything about it that is the visitor's to decide: which keys exist and
// how much the drawing of them gives away. the layout used to be a page of its own, which put
// two halves of one question in two places — and left the gear beside the board unable to
// answer either half of it
const KeypadSettings = () => {
  const { t } = useTranslation();

  const layouts = keyboards.map(({ name }) => ({ value: name, label: t(`options.layout.${name}`) }));

  const { keyboard, keypad } = useSelector(({ user }) => ({
    keyboard: user.keyboard,
    keypad: user.keypad,
  }));

  const { processSetUserSettings } = useActions();

  const { changeKeyboard } = useAppActions();

  const set = (settings: Partial<Keypad>) => processSetUserSettings({ keypad: settings });

  return (
    <Grid>
      {/* the one setting here that reaches further than its own paint — the keys the whole app
          types against and the language every run is spelled in both follow it. what that costs
          is `changeKeyboard`'s to know: this component reaching into the modes by name is how
          practice came to be left behind when it was added */}
      <Setting
        title={t('options.layout.title')}
        hint={t('options.layout.hint')}
      >
        <Segmented
          name={t('options.layout.title')}
          value={keyboard}
          onChange={changeKeyboard}
          options={layouts}
        />
      </Setting>

      <Setting
        title={t('options.design.title')}
        hint={t('options.design.hint')}
      >
        <Segmented
          name={t('options.design.title')}
          value={keypad.design}
          onChange={design => set({ design })}
          options={[
            { value: 'wash', label: t('options.design.wash') },
            { value: 'classic', label: t('options.design.classic') },
            { value: 'plain', label: t('options.design.plain') },
            { value: 'temperature', label: t('options.design.temperature') },
          ]}
        />
      </Setting>

      <Setting
        title={t('options.letters.title')}
        hint={t('options.letters.hint')}
      >
        <Segmented
          name={t('options.letters.title')}
          value={keypad.labels}
          onChange={labels => set({ labels })}
          options={[
            { value: true, label: t('options.show') },
            { value: false, label: t('options.hide') },
          ]}
        />
      </Setting>

      <Setting
        title={t('options.fingerColours.title')}
        hint={t('options.fingerColours.hint')}
      >
        <Segmented
          name={t('options.fingerColours.title')}
          value={keypad.fingerColours}
          onChange={fingerColours => set({ fingerColours })}
          options={[
            { value: true, label: t('options.show') },
            { value: false, label: t('options.hide') },
          ]}
        />
      </Setting>

      <Setting
        title={t('options.nextKey.title')}
        hint={t('options.nextKey.hint')}
      >
        <Segmented
          name={t('options.nextKey.title')}
          value={keypad.nextKey}
          onChange={nextKey => set({ nextKey })}
          options={[
            { value: true, label: t('options.nextKey.highlight') },
            { value: false, label: t('options.off') },
          ]}
        />
      </Setting>

      <Setting
        title={t('options.sound.title')}
        hint={t('options.sound.hint')}
      >
        <Segmented
          name={t('options.sound.title')}
          value={keypad.sound}
          onChange={sound => set({ sound })}
          options={[
            { value: false, label: t('options.off') },
            { value: true, label: t('options.on') },
          ]}
        />
      </Setting>
    </Grid>
  );
};

export default KeypadSettings;
