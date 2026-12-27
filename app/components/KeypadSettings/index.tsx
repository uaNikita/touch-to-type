import { useTranslation } from 'react-i18next';

import { useActions, useAppActions, useSelector } from 'store/react';
import Segmented from 'components/Segmented';
import Setting from 'components/Setting';
import Grid from 'components/Setting/Grid';
import Group from 'components/Setting/Group';
import Slider from 'components/Slider';

import { VOLUME_MAX, VOLUME_MIN, VOLUME_STEP } from 'constants/defaultState';
import { playKeySound } from 'utils';

import type { KeypadSettings as Keypad } from 'constants/defaultState';

import LayoutPicker from './LayoutPicker';

import styles from './keypad-settings.module.scss';

// the keyboard, and everything about it that is the visitor's to decide: which keys exist and
// how much the drawing of them gives away. one group, so the gear beside the board can answer
// both halves of the question
const KeypadSettings = () => {
  const { t } = useTranslation();

  const { keyboard, keypad } = useSelector(({ user }) => ({
    keyboard: user.keyboard,
    keypad: user.keypad,
  }));

  const { processSetUserSettings } = useActions();

  const { changeKeyboard } = useAppActions();

  const set = (settings: Partial<Keypad>) => processSetUserSettings({ keypad: settings });

  // which keyboard it is, what it gives away, and how it sounds
  return (
    <Grid>
      <Group>
        {/* the one setting here that reaches further than its own paint — the keys the whole app
            types against and the language every run is spelled in both follow it. what that costs
            is `changeKeyboard`'s to know: this component reaching into the modes by name is how
            practice came to be left behind when it was added */}
        <Setting
          title={t('options.layout.title')}
          hint={t('options.layout.hint')}
        >
          <LayoutPicker value={keyboard} onChange={changeKeyboard} />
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
      </Group>

      <Group>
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
          title={t('options.board.title')}
          hint={t('options.board.hint')}
        >
          <Segmented
            name={t('options.board.title')}
            value={keypad.board}
            onChange={board => set({ board })}
            options={[
              { value: 'everywhere', label: t('options.board.everywhere') },
              { value: 'learn', label: t('options.board.learn') },
            ]}
          />
        </Setting>
      </Group>

      <Group>
        {/* the three about sound answer with it, since nothing else on the settings page would */}
        <Setting
          title={t('options.sound.title')}
          hint={t('options.sound.hint')}
        >
          <Segmented
            name={t('options.sound.title')}
            value={keypad.sound}
            onChange={sound => {
              set({ sound });

              if (sound) {
                playKeySound('hit', keypad.volume);
              }
            }}
            options={[
              { value: false, label: t('options.off') },
              { value: true, label: t('options.on') },
            ]}
          />
        </Setting>

        <Setting
          title={t('options.missSound.title')}
          hint={t('options.missSound.hint')}
        >
          <Segmented
            name={t('options.missSound.title')}
            value={keypad.missSound}
            onChange={missSound => {
              set({ missSound });

              if (missSound) {
                playKeySound('miss', keypad.volume);
              }
            }}
            options={[
              { value: false, label: t('options.off') },
              { value: true, label: t('options.on') },
            ]}
          />
        </Setting>

        <Setting
          title={t('options.volume.title')}
          hint={t('options.volume.hint')}
        >
          <Slider
            name={t('options.volume.title')}
            valueText={percent => `${percent}%`}
            className={styles.slider}
            min={VOLUME_MIN}
            max={VOLUME_MAX}
            step={VOLUME_STEP}
            defaultValue={keypad.volume}
            onChange={volume => {
              set({ volume });
              playKeySound('hit', volume);
            }}
          />
        </Setting>
      </Group>
    </Grid>
  );
};

export default KeypadSettings;
