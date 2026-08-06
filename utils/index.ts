import _ from 'lodash';

import type { Key } from 'constants/languages/types';

import tempCookie from './tempCookie';
import tempLocalStorage from './tempLocalStorage';
import generateLearnLesson from './generateLearnLesson';

export {
  tempCookie,
  tempLocalStorage,
  generateLearnLesson,
};

// a character can need two keys: the one that carries it and, when it is the shifted
// one, the shift on the opposite hand
export const getIdsFromCharacter = (keys: Key[], character: string | null | undefined) => {
  const ids: string[] = [];

  if (!_.isString(character)) {
    return ids;
  }

  keys.forEach(({ key, shiftKey, hand, id }) => {
    if (key === character) {
      ids.push(id);
    }
    else if (shiftKey === character) {
      ids.push(id);

      if (hand === 'left') {
        ids.push('Right Shift');
      }
      else if (hand === 'right') {
        ids.push('Left Shift');
      }
    }
  });

  return ids;
};

export const normalizeString = (text: string): string => text.replace(/\r/g, '\n');

type PlainObject = Record<string, unknown>;

// deep merge for the store, in place of immutable's mergeDeep. two things it does that
// `_.merge` does not: an array in the source replaces the one it lands on rather than
// merging into it — `statistic` and `letters` both arrive whole, from the server or the
// cookie, and merging them element-wise corrupts them — and a branch the
// source does not mention keeps its reference, so nothing is copied that did not change
const mergeTwo = (target: PlainObject, source: PlainObject): PlainObject => (
  Object.keys(source).reduce<PlainObject>((result, key) => {
    const value = source[key];
    const current = result[key];

    result[key] = _.isPlainObject(value)
      ? mergeTwo(_.isPlainObject(current) ? current as PlainObject : {}, value as PlainObject)
      : value;

    return result;
  }, { ...target })
);

// the first source is the base and dictates the result: every later one overrides a
// branch the base already has, so nothing a caller reads can go missing.
// `object` rather than PlainObject as the constraint, because an interface has no index
// signature and so is not assignable to Record<string, unknown> — which is every slice
export const mergeState = <T extends object>(...sources: [T, ...object[]]): T => (
  sources.reduce((target, source) => mergeTwo(target as PlainObject, source as PlainObject)) as T
);

export const getHiddenCharacters = (text: string): string => (
  text
    .replace(/ /g, '<span class="space">&middot;</span><span class="separator"></span>')
    .replace(/\n/g, '<span class="enter">↵</span><br />')
);

export const convertTextToHtml = (text: string): string => text.replace(/\n/g, '<br />');
