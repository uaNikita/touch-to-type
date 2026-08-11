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

const get = (): TempState => {
  const compressed = Cookies.get(ANONYMOUS_STATE);

  if (!compressed) {
    return {};
  }

  return JSON.parse(LZString.decompressFromEncodedURIComponent(compressed));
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
