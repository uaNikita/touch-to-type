// the click on a correct keystroke, and the reason it is synthesised rather than a file: it
// has to be short enough not to lag behind the typing, and an <audio> element cannot be
// retriggered before it has finished. one oscillator per keystroke, ~25 ms, is cheaper than
// the fetch a sample would cost and never falls behind.
//
// the context is built on the first keystroke rather than at import, because a browser will
// not let one start outside a gesture — and a page nobody types on should not open an audio
// device at all

let context: AudioContext | null = null;

const audioContext = () => {
  if (context) {
    return context;
  }

  const Constructor = window.AudioContext;

  if (!Constructor) {
    return null;
  }

  context = new Constructor();

  return context;
};

const playKeySound = () => {
  // a render must not make a sound, and never can: this is only ever reached from a keystroke
  if (import.meta.env.SSR) {
    return;
  }

  const audio = audioContext();

  if (!audio) {
    return;
  }

  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(1400, now);

  // an abrupt stop is a click of its own, so the level is taken down rather than cut. it
  // starts low: this plays under every character of a lesson and is meant to be felt more
  // than heard
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);

  oscillator.connect(gain).connect(audio.destination);

  oscillator.start(now);
  oscillator.stop(now + 0.03);
};

export default playKeySound;
