// an anonymous visitor's state, and now the whole of it — small enough to ride on every
// request, which is what lets the server hydrate the store from it before the first byte.
// tempLocalStorage held whatever was too big for that, and what it held was the statistic;
// the page that drew it is behind an account now, so nothing is left on the other side
//
// compressed rather than plain, because it does not otherwise fit: at level 22 the state is
// ~2.6 kB of json, and uri-encoding json inflates it past the 4 kB a browser stores

import Cookies from 'js-cookie';
import LZString from 'lz-string';
import _ from 'lodash';

import { ANONYMOUS_STATE, browserAttributes } from 'constants/cookies';

// a slice of the store, kept opaque here: this module only compresses whatever it is
// handed, and the store is what knows the shape
type TempState = Record<string, unknown>;

// what the cookie decompresses to, or null for anything that is not a json object. **a cookie
// this module did not write is a visitor's own to send**, so nothing that reads one may throw:
// it arrives on every request and with every save, and three things can go wrong. LZString
// answers null for a string it did not compress, and `JSON.parse(null)` is `null` rather than
// an error — which is the quiet one, since `_.set(null, …)` then does nothing and the visitor
// silently stops keeping their settings for good. JSON.parse throws on a string it did not
// write. and a cookie holding a bare number or an array is not something a slice spreads out of.
//
// exported because the server reads the same cookie during hydration, and two readers of one
// value that disagreed about what a bad one means is exactly the bug this is
export const decode = (compressed: string): TempState | null => {
  try {
    const json = LZString.decompressFromEncodedURIComponent(compressed);
    const state: unknown = json && JSON.parse(json);

    return state && typeof state === 'object' && !Array.isArray(state)
      ? state as TempState
      : null;
  }
  catch {
    return null;
  }
};

const get = (): TempState => {
  const compressed = Cookies.get(ANONYMOUS_STATE);

  return (compressed && decode(compressed)) || {};
};

const set = (state: TempState) => {
  Cookies.set(
    ANONYMOUS_STATE,
    LZString.compressToEncodedURIComponent(JSON.stringify(state)),
    browserAttributes(),
  );
};

const path = (pathToProp: string, val: unknown) => set(_.set(get(), pathToProp, val));

const assign = (objToExtend: TempState) => set(_.merge(get(), objToExtend));

const clear = () => Cookies.remove(ANONYMOUS_STATE);

export default {
  get,
  set,
  path,
  assign,
  clear,
};
