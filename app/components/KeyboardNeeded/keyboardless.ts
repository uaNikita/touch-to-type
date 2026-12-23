// the stylesheet's own query, from static/styles/_keyboardless.scss, which says what it catches
// and why. the stylesheet decides what is drawn; this is for what a page would otherwise do as it
// arrives, which hiding it does not stop — /race asks for a race on arrival, and a racer who can
// never type would sit in somebody else's lane until the clock ran out. keep the two the same
export const KEYBOARDLESS = '(max-width: 47.99rem) and (hover: none), not all and (any-pointer: fine)';

// browser-only: call it from an effect or a handler, never during a render
export const isKeyboardless = () => window.matchMedia(KEYBOARDLESS).matches;

// a page that reads as well on a phone as anywhere says so with `export const handle = readable`,
// and routes/layout.tsx then leaves it alone. a page that does not is one that needs typing, or
// a window wider than a phone's, and the visitor is shown the notice in its place
export const readable = { readable: true } as const;

export const isReadable = (handle: unknown) => (
  (handle as { readable?: boolean } | null | undefined)?.readable === true
);
