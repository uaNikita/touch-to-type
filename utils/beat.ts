import gainOf from './volume';

// the metronome's sample. one element for the page: a beat cuts off the one before it, and the
// slider that sets its volume plays the very same one
let audio: HTMLAudioElement | null = null;

export const playBeat = (volume: number) => {
  audio ??= new Audio('/media/metronome.mp3');

  audio.volume = gainOf(volume);
  audio.currentTime = 0;

  // `play()` rejects when the browser has not counted an interaction yet, and
  // `stopBeat` rejects whatever was in flight. neither is worth a word, and an
  // unhandled rejection every 300 ms is noise
  audio.play().catch(() => {});
};

export const stopBeat = () => audio?.pause();
