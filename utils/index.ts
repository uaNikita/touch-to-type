import * as _ from 'lodash-es';

import type { Key } from 'constants/languages/types';

import anonymousState from './anonymousState';
import generateLearnLesson from './generateLearnLesson';
import playKeySound from './keySound';

export {
  anonymousState,
  generateLearnLesson,
  playKeySound,
};

// a character can need two keys: the one that carries it and, when it is the shifted one, the
// Shift on the opposite hand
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

export type ShiftSide = 'left' | 'right';

// the Shift on the other hand from the character's key, the one getIdsFromCharacter lights. null
// for a character some key types without Shift, and for one whose key has no hand to be opposite to
export const shiftFor = (keys: Key[], character: string): ShiftSide | null => {
  if (keys.some(({ key }) => key === character)) {
    return null;
  }

  const hand = keys.find(({ shiftKey }) => shiftKey === character)?.hand;

  if (hand === 'left') {
    return 'right';
  }

  return hand === 'right' ? 'left' : null;
};

type PlainObject = Record<string, unknown>;

// deep merge for the store. two things it does that `_.merge` does not: an array in the source
// replaces the one it lands on, since merging the learn mode's `letters` element-wise corrupts
// them, and a branch the source does not mention keeps its reference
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

// the first source is the base, and every later one overrides what it has, so nothing a caller
// reads can go missing. `object` rather than PlainObject as the constraint, because an interface
// has no index signature and so is not assignable to Record<string, unknown>
export const mergeState = <T extends object>(...sources: [T, ...object[]]): T => (
  sources.reduce((target, source) => mergeTwo(target as PlainObject, source as PlainObject)) as T
);
