// an anonymous visitor's state, kept small enough to ride on every request — which is what
// lets the server hydrate the store from it before the first byte. anything larger belongs
// in tempLocalStorage, which the server cannot see

import Cookies from 'js-cookie';
import LZString from 'lz-string';
import _ from 'lodash';

// a slice of the store, kept opaque here: this module only compresses whatever it is
// handed, and the store is what knows the shape
type TempState = Record<string, unknown>;

const cookieName = 'tt_temp';

const get = (): TempState => {
  const compressed = Cookies.get(cookieName);

  if (!compressed) {
    return {};
  }

  return JSON.parse(LZString.decompressFromEncodedURIComponent(compressed));
};

const set = (state: TempState) => {
  Cookies.set(cookieName, LZString.compressToEncodedURIComponent(JSON.stringify(state)));
};

const path = (pathToProp: string, val: unknown) => set(_.set(get(), pathToProp, val));

const assign = (objToExtend: TempState) => set(_.merge(get(), objToExtend));

const clear = () => Cookies.remove(cookieName);

export default {
  get,
  set,
  path,
  assign,
  clear,
};
