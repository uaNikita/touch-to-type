import { useEffect, useRef, useState } from 'react';

import { useSelector } from 'store/react';
import { playBeat, stopBeat } from 'utils/beat';

// the beat, and nothing else: its controls are a settings row in `components/LineSettings`. this
// has to be mounted whether or not that panel is open, or the metronome would stop when the
// settings were closed. hence a component that renders null
const Metronome = () => {
  const { on, interval, volume } = useSelector(({ user }) => user.metronome);

  // `on` is the setting; this is whether a beat is actually running. the two part company while the
  // tab is in the background, and until the visitor has touched the page at all: a browser will not
  // play a sound before there has been an interaction
  const [beating, setBeating] = useState(false);
  const [interacted, setInteracted] = useState(false);

  // the beat reads both off a ref rather than closing over them, so dragging a slider changes
  // the next beat instead of restarting the run of them under the cursor
  const current = useRef({ interval, volume });

  useEffect(() => {
    current.current = { interval, volume };
  }, [interval, volume]);

  useEffect(() => {
    const start = () => setInteracted(true);

    window.addEventListener('keydown', start, { once: true });
    window.addEventListener('pointerdown', start, { once: true });

    return () => {
      window.removeEventListener('keydown', start);
      window.removeEventListener('pointerdown', start);
    };
  }, []);

  useEffect(() => {
    const stop = () => setBeating(false);
    const resume = () => setBeating(on && interacted);

    resume();

    window.addEventListener('blur', stop);
    window.addEventListener('focus', resume);

    return () => {
      window.removeEventListener('blur', stop);
      window.removeEventListener('focus', resume);
    };
  }, [on, interacted]);

  useEffect(() => {
    if (!beating) {
      return undefined;
    }

    let timeout: ReturnType<typeof setTimeout>;

    const play = () => {
      playBeat(current.current.volume);

      timeout = setTimeout(play, current.current.interval);
    };

    play();

    return () => {
      clearTimeout(timeout);

      stopBeat();
    };
  }, [beating]);

  return null;
};

export default Metronome;
