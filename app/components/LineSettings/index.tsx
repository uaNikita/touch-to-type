import { useActions, useSelector } from 'store/react';
import Segmented from 'components/Segmented';
import Setting from 'components/Setting';
import Grid from 'components/Setting/Grid';
import Slider from 'components/Slider';

import { METRONOME_MAX_MS, METRONOME_MIN_MS, METRONOME_STEP_MS } from 'constants/defaultState';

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

  // the grid fills row by row, so the order here alternates between its two columns: the text
  // on the left — font, weight, whitespace — and the caret on the right, with the metronome
  // last under it
  return (
    <Grid>
      <Setting
        title="Font"
        hint="Applies to the typing line. The interface stays on Inter."
      >
        <Segmented
          name="Font"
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
        title="Caret shape"
        hint="The bigger the shape, the louder the current position reads."
      >
        <Segmented
          name="Caret shape"
          value={line.caret}
          onChange={caret => set({ caret })}
          options={[
            { value: 'block', label: 'Block' },
            { value: 'box', label: 'Box' },
            { value: 'line', label: 'Line' },
            { value: 'underline', label: 'Underline' },
          ]}
        />
      </Setting>

      <Setting
        title="Weight"
        hint="A heavier line is easier to hold on to at speed."
      >
        <Segmented
          name="Weight"
          value={line.weight}
          onChange={weight => set({ weight })}
          options={[
            { value: 400, label: 'Regular' },
            { value: 600, label: 'Semibold' },
          ]}
        />
      </Setting>

      <Setting
        title="Caret movement"
        hint="Smooth is calmer; jumping keeps the beat of each keystroke."
      >
        <Segmented
          name="Caret movement"
          value={line.caretMovement}
          onChange={caretMovement => set({ caretMovement })}
          options={[
            { value: 'jump', label: 'Jumping' },
            { value: 'smooth', label: 'Smooth' },
          ]}
        />
      </Setting>

      <Setting
        title="Whitespace"
        hint="A mark where every space belongs — harder to skip one."
      >
        <Segmented
          name="Whitespace"
          value={whitespace}
          onChange={setWhitespace}
          options={[
            { value: 'none', label: 'None' },
            { value: 'bar', label: 'Bar' },
            { value: 'bullet', label: 'Bullet' },
          ]}
        />
      </Setting>

      <Setting
        title="Metronome"
        hint="A beat to type to. Slower is not easier — it is the pace you are asked to keep."
      >
        <Segmented
          name="Metronome"
          value={metronome.on}
          onChange={on => setMetronome({ on })}
          options={[
            { value: false, label: 'Off' },
            { value: true, label: 'On' },
          ]}
        />

        {/* the beat runs from `user.metronome` wherever this panel is, so the slider can be
            dragged mid-lesson and the next interval is the new one — see the metronome in
            components/TypingActions, which is what actually keeps time */}
        <Slider
          className={styles.slider}
          min={METRONOME_MIN_MS}
          max={METRONOME_MAX_MS}
          step={METRONOME_STEP_MS}
          defaultValue={metronome.interval}
          onChange={interval => setMetronome({ interval })}
        />
      </Setting>
    </Grid>
  );
};

export default LineSettings;
