import gainOf from './volume';

// the metronome's sample. one element for the page: a beat cuts off the one before it, and the
// slider that sets its volume plays the very same one
let audio: HTMLAudioElement | null = null;

export const playBeat = (volume: number) => {
  audio ??= new Audio('/media/metronome.mp3');

  audio.volume = gainOf(volume);
  audio.currentTime = 0;

  // `play()` answers a promise, and it rejects rather than throwing: a browser that has not
  // counted the interaction yet refuses, and `stopBeat` rejects whatever was in flight. neither
  // is worth a word — the beat is a convenience — but an unhandled rejection every 300 ms is
  // noise nobody can turn off
  audio.play().catch(() => {});
};

export const stopBeat = () => audio?.pause();
