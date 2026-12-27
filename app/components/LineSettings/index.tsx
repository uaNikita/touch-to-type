import { useTranslation } from 'react-i18next';

import { useActions, useSelector } from 'store/react';
import Segmented from 'components/Segmented';
import Setting from 'components/Setting';
import Grid from 'components/Setting/Grid';
import Group from 'components/Setting/Group';
import Slider from 'components/Slider';

import {
  METRONOME_MAX_MS, METRONOME_MIN_MS, METRONOME_STEP_MS, VOLUME_MAX, VOLUME_MIN, VOLUME_STEP,
} from 'constants/defaultState';
import { playBeat } from 'utils/beat';

import type { LineSettings as Line, Metronome } from 'constants/defaultState';

import styles from './line-settings.module.scss';

// the three-way control the design draws, folded back into the two values the store keeps:
// whether marks are shown, and which mark. turning them off leaves whitespaceMark alone, so
// switching back on restores the mark that was chosen rather than a default bullet
type Whitespace = 'none' | Line['whitespaceMark'];

// how the typing line is drawn, and the same group wherever it is opened from — the options
// page and the panel beside the line itself both render this. it is not a form: every control
// applies as it is pressed, so there is nothing to submit and nothing to hold valid
const LineSettings = () => {
  const { t } = useTranslation();

  const { line, metronome } = useSelector(({ user }) => ({
    line: user.line,
    metronome: user.metronome,
  }));

  const { processSetUserSettings } = useActions();

  const set = (settings: Partial<Line>) => processSetUserSettings({ line: settings });

  const setMetronome = (settings: Partial<Metronome>) => (
    processSetUserSettings({ metronome: settings })
  );

  const whitespace: Whitespace = line.whitespace ? line.whitespaceMark : 'none';

  const setWhitespace = (value: Whitespace) => (
    value === 'none'
      ? set({ whitespace: false })
      : set({ whitespace: true, whitespaceMark: value })
  );

  // the text, the caret, and the beat to type to
  return (
    <Grid>
      <Group>
        <Setting
          title={t('options.font.title')}
          hint={t('options.font.hint')}
        >
          <Segmented
            name={t('options.font.title')}
            value={line.font}
            onChange={font => set({ font })}
            options={[
              { value: 'sans', label: 'Inter' },
              { value: 'serif', label: 'Source Serif 4' },
              { value: 'mono', label: 'Source Code Pro' },
            ]}
          />
        </Setting>

        <Setting
          title={t('options.size.title')}
          hint={t('options.size.hint')}
        >
          <Segmented
            name={t('options.size.title')}
            value={line.size}
            onChange={size => set({ size })}
            options={[
              { value: 'small', label: t('options.size.small') },
              { value: 'regular', label: t('options.size.regular') },
              { value: 'large', label: t('options.size.large') },
            ]}
          />
        </Setting>

        <Setting
          title={t('options.weight.title')}
          hint={t('options.weight.hint')}
        >
          <Segmented
            name={t('options.weight.title')}
            value={line.weight}
            onChange={weight => set({ weight })}
            options={[
              { value: 400, label: t('options.weight.regular') },
              { value: 600, label: t('options.weight.semibold') },
            ]}
          />
        </Setting>

        <Setting
          title={t('options.whitespace.title')}
          hint={t('options.whitespace.hint')}
        >
          <Segmented
            name={t('options.whitespace.title')}
            value={whitespace}
            onChange={setWhitespace}
            options={[
              { value: 'none', label: t('options.whitespace.none') },
              { value: 'bar', label: t('options.whitespace.bar') },
              { value: 'bullet', label: t('options.whitespace.bullet') },
            ]}
          />
        </Setting>
      </Group>

      <Group>
        <Setting
          title={t('options.caret.title')}
          hint={t('options.caret.hint')}
        >
          <Segmented
            name={t('options.caret.title')}
            value={line.caret}
            onChange={caret => set({ caret })}
            options={[
              { value: 'block', label: t('options.caret.block') },
              { value: 'box', label: t('options.caret.box') },
              { value: 'line', label: t('options.caret.line') },
              { value: 'underline', label: t('options.caret.underline') },
            ]}
          />
        </Setting>

        <Setting
          title={t('options.caretMovement.title')}
          hint={t('options.caretMovement.hint')}
        >
          <Segmented
            name={t('options.caretMovement.title')}
            value={line.caretMovement}
            onChange={caretMovement => set({ caretMovement })}
            options={[
              { value: 'jump', label: t('options.caretMovement.jump') },
              { value: 'smooth', label: t('options.caretMovement.smooth') },
            ]}
          />
        </Setting>
      </Group>

      <Group>
        <Setting
          title={t('options.metronome.title')}
          hint={t('options.metronome.hint')}
        >
          <Segmented
            name={t('options.metronome.title')}
            value={metronome.on}
            onChange={on => setMetronome({ on })}
            options={[
              { value: false, label: t('options.off') },
              { value: true, label: t('options.on') },
            ]}
          />

          {/* the beat runs from `user.metronome` wherever this panel is, so the slider can be
              dragged mid-lesson and the next interval is the new one — see the metronome in
              components/TypingActions, which is what actually keeps time */}
          <Slider
            name={t('options.metronome.interval')}
            valueText={ms => t('options.metronome.value', { ms })}
            className={styles.slider}
            min={METRONOME_MIN_MS}
            max={METRONOME_MAX_MS}
            step={METRONOME_STEP_MS}
            defaultValue={metronome.interval}
            onChange={interval => setMetronome({ interval })}
          />
        </Setting>

        <Setting
          title={t('options.metronomeVolume.title')}
          hint={t('options.metronomeVolume.hint')}
        >
          <Slider
            name={t('options.metronomeVolume.title')}
            valueText={percent => `${percent}%`}
            className={styles.slider}
            min={VOLUME_MIN}
            max={VOLUME_MAX}
            step={VOLUME_STEP}
            defaultValue={metronome.volume}
            onChange={volume => {
              setMetronome({ volume });
              playBeat(volume);
            }}
          />
        </Setting>
      </Group>
    </Grid>
  );
};

export default LineSettings;
