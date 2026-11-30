// the two cookies an anonymous visitor carries, and the only two the app sets itself — the
// session cookie is better-auth's. a signed-in visitor has neither of these: the session
// replaces the id and postgres replaces the state.
//
// one module for both because five call sites write them across both halves of the vite split,
// and a name or an attribute that disagreed between two of them would be a cookie silently
// shadowing itself. the race socket is on node's side and reaches this file relatively, so
// nothing here may use an alias or read the dom at import time.

// who the visitor is: hex the server mints, and the only thing a race has to call a spectator
// without an account by. not a credential — anyone can write their own
export const ANONYMOUS_ID = 'tt_anonymous_id';

// the server mints one on a first visit and the browser on a sign-out, which is why it is
// written with the `crypto` both of them have
export const newAnonymousId = () => Array.from(
  crypto.getRandomValues(new Uint8Array(8)),
  byte => byte.toString(16).padStart(2, '0'),
).join('');

// what they have done: their settings and their learn progress, compressed. it was `tt_temp`,
// which named how the value felt rather than what it held — and it is the least temporary
// thing a guest owns
export const ANONYMOUS_STATE = 'tt_anonymous_state';

// a year, and the point of it is that it is not "until the browser closes". both cookies went
// without an expiry, so quitting the browser threw away a guest's settings and every level
// they had earned — the one thing either is for is outliving the page
export const COOKIE_DAYS = 365;

// express takes milliseconds where js-cookie takes days
export const COOKIE_MAX_AGE_MS = COOKIE_DAYS * 24 * 60 * 60 * 1000;

// what the browser writes them with. `lax` still sends them when a visitor follows a link in
// from outside, which is exactly when the theme and the level have to already be right, and
// withholds them from a cross-site POST.
//
// a function rather than a constant because `secure` is read at call time: this module is
// evaluated during ssr too, where there is no location to ask. asking the real protocol is
// also what keeps it from being set on an http deployment, where the browser would refuse
// the cookie and every page would mint a fresh id
export const browserAttributes = () => ({
  expires: COOKIE_DAYS,
  sameSite: 'lax' as const,
  secure: typeof location !== 'undefined' && location.protocol === 'https:',
});
