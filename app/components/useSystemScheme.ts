import { useSyncExternalStore } from 'react';

import type { Theme } from 'constants/defaultState';

export type Scheme = Exclude<Theme, 'system'>;

// the visitor's own light-or-dark setting, which is what the `system` theme follows. only the
// browser knows it, so on the server this answers a guess: `light`. anything that has to be
// right on the first paint cannot come from here — the toggle's icon is picked by the
// stylesheet for that reason. its label does come from here, and is put right as the page
// hydrates
const QUERY = '(prefers-color-scheme: dark)';

export const subscribeToSystemScheme = (changed: () => void) => {
  const media = window.matchMedia(QUERY);

  media.addEventListener('change', changed);

  return () => media.removeEventListener('change', changed);
};

const systemScheme = (): Scheme => (window.matchMedia(QUERY).matches ? 'dark' : 'light');

export const useSystemScheme = () => useSyncExternalStore<Scheme>(
  subscribeToSystemScheme,
  systemScheme,
  () => 'light',
);
