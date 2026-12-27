import gainOf from './volume';

// the click on a correct keystroke and the thud on a missed one, and the reason they are
// synthesised rather than files: a sound here has to be short enough not to lag behind the typing,
// and an <audio> element cannot be retriggered before it has finished. one oscillator per
// keystroke, ~25 ms, is cheaper than the fetch a sample would cost and never falls behind.
//
// the context is built on the first keystroke rather than at import, because a browser will
// not let one start outside a gesture — and a page nobody types on should not open an audio
// device at all

let context: AudioContext | null = null;

// told apart by pitch and length rather than by loudness, so a miss is heard without being
// louder than the typing around it. the level is the gain at full volume, and the low one needs
// more of it to sound as loud
const SOUNDS = {
  hit: { hertz: 1400, seconds: 0.025, level: 0.24 },
  miss: { hertz: 196, seconds: 0.09, level: 0.6 },
};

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

const playKeySound = (kind: keyof typeof SOUNDS, volume: number) => {
  // a render must not make a sound, and never can: this is only ever reached from a keystroke or
  // from the settings that turn it on
  if (import.meta.env.SSR) {
    return;
  }

  const audio = audioContext();

  if (!audio) {
    return;
  }

  const { hertz, seconds, level } = SOUNDS[kind];
  const now = audio.currentTime;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(hertz, now);

  // an abrupt stop is a click of its own, so the level is taken down rather than cut. it
  // starts low: this plays under every character of a lesson and is meant to be felt more
  // than heard
  gain.gain.setValueAtTime(level * gainOf(volume), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);

  oscillator.connect(gain).connect(audio.destination);

  oscillator.start(now);
  oscillator.stop(now + seconds + 0.005);
};

export default playKeySound;
