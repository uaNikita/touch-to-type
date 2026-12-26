import { useEffect, useSyncExternalStore } from 'react';

// what an animal can be doing, each a file of its own beside the still drawing
export const ANIMAL_STATES = ['ready', 'run', 'joy', 'tired'] as const;

export type AnimalState = typeof ANIMAL_STATES[number];

// the svgs as text, by file name. only an effect fills this, so on the server it stays empty
// and no request ever sees another's
const drawings = new Map<string, string>();

const asked = new Set<string>();
const listeners = new Set<() => void>();

const load = async (file: string) => {
  if (asked.has(file)) {
    return;
  }

  asked.add(file);

  try {
    const response = await fetch(`/animals/${file}.svg`);

    if (!response.ok) {
      throw new Error(`${response.status}`);
    }

    drawings.set(file, await response.text());
    listeners.forEach(listener => listener());
  }
  catch {
    // the lane does without it, and the next racer to wear this animal asks again
    asked.delete(file);
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

const useFile = (file: string) => (
  useSyncExternalStore(subscribe, () => drawings.get(file), () => undefined)
);

// the drawing to show now: the state asked for, or the still one until that has arrived. all
// four states are fetched the moment an animal is on screen — a racer's is in the lobby, so by
// the gun every change of state is already here
export const useDrawing = (name: string, state?: AnimalState) => {
  const still = useFile(name);
  const moving = useFile(`${name}-${state}`);

  const moves = state !== undefined;

  useEffect(() => {
    load(name);

    if (moves) {
      ANIMAL_STATES.forEach(one => load(`${name}-${one}`));
    }
  }, [name, moves]);

  return moving ?? still;
};
