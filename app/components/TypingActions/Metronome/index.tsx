import { useEffect, useRef, useState } from 'react';

import { useSelector } from 'store/react';

// the beat, and nothing else: the metronome's two controls are a settings row now, beside the
// caret and the whitespace mark in `components/LineSettings`. what is left here is the part
// that has to be mounted whether or not that panel is open — a metronome that stopped when the
// settings were closed would be no metronome at all.
//
// it renders null on purpose. the alternative was to hang the audio off the panel and keep it
// alive some other way, which is a second lifetime to reason about for no gain
const Metronome = () => {
  const { on, interval } = useSelector(({ user }) => user.metronome);

  // `on` is the setting; this is whether a beat is actually running. the two part company
  // while the tab is in the background, and until the visitor has touched the page at all:
  // a browser will not play a sound before there has been an interaction, and in a typing
  // mode the first keystroke is never far off
  const [beating, setBeating] = useState(false);
  const [interacted, setInteracted] = useState(false);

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
      audio.current!.currentTime = 0;

      // `play()` answers a promise, and it rejects rather than throwing: a browser that has not
      // counted the interaction yet refuses, and the `pause()` in the teardown below rejects
      // whatever was in flight. neither is worth a word — the beat is a convenience — but an
      // unhandled rejection every 300 ms is noise nobody can turn off
      audio.current!.play().catch(() => {});

      timeout = setTimeout(play, currentInterval.current);
    };

    play();

    return () => {
      clearTimeout(timeout);

      audio.current!.pause();
    };
  }, [beating]);

  return null;
};

export default Metronome;
