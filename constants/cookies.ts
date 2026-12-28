// the two cookies the app sets itself, both an anonymous visitor's: the session
// cookie is better-auth's.
//
// one module, because call sites on both halves of the vite split write them, and a name or an
// attribute that disagreed would be a cookie silently shadowing itself. the race socket reaches
// this file from node's side, so nothing here may use an alias or read the dom at import time

// who the visitor is: the only thing a race has to call a spectator without an account by. not a
// credential, since anyone can write their own
export const ANONYMOUS_ID = 'tt_anonymous_id';

// the server mints one on a first visit and the browser on a sign-out, so it is written with the
// `crypto` both of them have
export const newAnonymousId = () => Array.from(
  crypto.getRandomValues(new Uint8Array(8)),
  byte => byte.toString(16).padStart(2, '0'),
).join('');

// what they have done: their settings and the level of each course, compressed. the letter scores
// are in local storage (utils/anonymousState.ts)
export const ANONYMOUS_STATE = 'tt_anonymous_state';

// a session cookie would throw away a guest's settings and every level they had earned
// as they quit the browser
const COOKIE_DAYS = 365;

// express takes milliseconds where js-cookie takes days
export const COOKIE_MAX_AGE_MS = COOKIE_DAYS * 24 * 60 * 60 * 1000;

// `lax` still sends them when a visitor follows a link in from outside, when the theme and the
// level have to already be right, and withholds them from a cross-site POST.
//
// a function rather than a constant because this module is evaluated during ssr too, where there is
// no location to ask. the real protocol, because a browser refuses a `secure` cookie over http and
// every page would then mint a fresh id
export const browserAttributes = () => ({
  expires: COOKIE_DAYS,
  sameSite: 'lax' as const,
  secure: typeof location !== 'undefined' && location.protocol === 'https:',
});
