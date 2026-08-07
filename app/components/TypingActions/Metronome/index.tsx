import { useEffect, useRef, useState } from 'react';

import { useActions, useSelector } from 'store/react';
import type { Metronome as MetronomeSettings } from 'constants/defaultState';
import Slider from 'components/Slider';
import { Pause, Play } from 'lucide-react';

import styles from './metronome.module.scss';

const Metronome = () => {
  const { on, interval } = useSelector(({ user }) => user.metronome);

  const { processSetUserSettings } = useActions();

  const setMetronomeOptions = (metronome: Partial<MetronomeSettings>) => (
    processSetUserSettings({ metronome })
  );

  // `on` is the setting; this is whether a beat is actually running. the two part company
  // while the tab is in the background, and a metronome that is already on when the page
  // loads stays quiet until the button is clicked or the tab is left and come back to —
  // a sound cannot start before there has been an interaction anyway
  const [beating, setBeating] = useState(false);

  const [isSettingOpen, setIsSettingOpen] = useState(false);

  const audio = useRef<HTMLAudioElement | null>(null);

  // the beat reads the gap off a ref rather than closing over it, so dragging the slider
  // changes the next interval instead of restarting the beat under the cursor
  const currentInterval = useRef(interval);

  useEffect(() => {
    currentInterval.current = interval;
  }, [interval]);

  useEffect(() => {
    audio.current = new Audio('/media/metronome.mp3');
  }, []);

  useEffect(() => {
    const stop = () => setBeating(false);
    const resume = () => setBeating(on);

    window.addEventListener('blur', stop);
    window.addEventListener('focus', resume);

    return () => {
      window.removeEventListener('blur', stop);
      window.removeEventListener('focus', resume);
    };
  }, [on]);

  useEffect(() => {
    if (!beating) {
      return undefined;
    }

    let timeout: ReturnType<typeof setTimeout>;

    const play = () => {
      audio.current!.currentTime = 0;
      audio.current!.play();

      timeout = setTimeout(play, currentInterval.current);
    };

    play();

    return () => {
      clearTimeout(timeout);

      audio.current!.pause();
    };
  }, [beating]);

  // the settings only open for a cursor that stays. this was an `_.debounce` and a flag
  // saying whether the cursor was still there, which is the timer below written twice
  const opening = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(opening.current), []);

  const handleMouseEnter = () => {
    opening.current = setTimeout(() => setIsSettingOpen(true), 500);
  };

  const handleMouseLeave = () => {
    clearTimeout(opening.current);

    setIsSettingOpen(false);
  };

  const handleClick = () => {
    setBeating(!on);

    setMetronomeOptions({ on: !on });
  };

  return (
    <div
      className={`drop-down ${styles.metronome}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        className={`drop-down__button ${styles.btn}`}
        onClick={handleClick}
        title="Metronome"
        aria-label="Metronome"
      >
        {on ? <Pause /> : <Play />}
      </button>

      {isSettingOpen && (
        <div className={`drop-down__dd ${styles.rangeWrap}`}>
          <Slider
            className={styles.slider}
            vertical
            min={0}
            max={1700}
            defaultValue={2000 - interval}
            onChange={value => setMetronomeOptions({ interval: 2000 - value })}
          />
        </div>
      )}
    </div>
  );
};

export default Metronome;
