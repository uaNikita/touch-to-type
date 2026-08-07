// the other half of an anonymous visitor's state: whatever is too big for the cookie, and
// so too big for the server to be handed on every request. the statistic is what this holds

import Cookies from 'js-cookie';
import LZString from 'lz-string';
import _ from 'lodash';

// see the note in tempCookie: the shape is the store's business, not this module's
type TempState = Record<string, unknown>;

const name = 'tt';

// not the data, only a flag the server reads: it cannot see localStorage, and its
// absence is what tells the initial state to fall back to the overwritable defaults
const cookieName = 'tt_ls';

const get = (): TempState => {
  const compressed = window.localStorage.getItem(name);

  if (!compressed) {
    return {};
  }

  return JSON.parse(LZString.decompressFromEncodedURIComponent(compressed));
};

const set = (state: TempState) => {
  window.localStorage.setItem(name, LZString.compressToEncodedURIComponent(JSON.stringify(state)));
  Cookies.set(cookieName, '1');
};

const path = (pathToProp: string, val: unknown) => set(_.set(get(), pathToProp, val));

const assign = (objToExtend: TempState) => set(_.merge(get(), objToExtend));

const clear = () => {
  window.localStorage.removeItem(name);
  Cookies.remove(cookieName);
};

export default {
  get,
  set,
  path,
  assign,
  clear,
};
