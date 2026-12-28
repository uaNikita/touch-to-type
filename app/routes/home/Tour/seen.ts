// how many of the tour's parts this browser has been through, so that none of them comes twice.
// it is in local storage with an account as well as without one: what it answers is whether the
// page has explained itself here, which is no preference and not worth a column.
//
// the count is kept in memory too, because local storage can be switched off, and then the hints
// would come back on every way into the page
const TOUR = 'tt_tour';

let seen: number | undefined;

const listeners = new Set<() => void>();

const stored = () => {
  try {
    return Number(window.localStorage.getItem(TOUR)) || 0;
  }
  catch {
    return 0;
  }
};

export const seenParts = () => {
  seen ??= stored();

  return seen;
};

export const markSeen = (parts: number) => {
  seen = parts;

  try {
    window.localStorage.setItem(TOUR, String(parts));
  }
  catch {
    // see above: the count in memory is what is left
  }

  listeners.forEach(listener => listener());
};

export const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};
