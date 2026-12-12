import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE, LOCALES } from 'utils/locale';

import { i18nFor, resources } from '.';

// what a translation can get wrong without anything else noticing: a string never translated,
// which i18next quietly shows in english; a plural missing a form the language needs, so
// "5 урок" rather than "5 уроков"; a {{value}} or a <tag> renamed, so the number or the link
// silently drops out of the sentence; and a key left over after the english one went

const PLURAL = /_(zero|one|two|few|many|other)$/;

const leaves = (node: object, prefix = ''): [string, string][] => Object.entries(node).flatMap(
  ([key, value]) => (typeof value === 'string'
    ? [[`${prefix}${key}`, value] as [string, string]]
    : leaves(value as object, `${prefix}${key}.`)),
);

const valuesIn = (text: string) => new Set([...text.matchAll(/\{\{\s*(\w+)/g)].map(m => m[1]));
const tagsIn = (text: string) => new Set([...text.matchAll(/<(\w+)>/g)].map(m => m[1]));

// every string of a locale grouped under its key without the plural suffix
const byBase = (strings: [string, string][]) => {
  const groups = new Map<string, Map<string, string>>();

  for (const [key, text] of strings) {
    const base = key.replace(PLURAL, '');
    const form = PLURAL.exec(key)?.[1] ?? '';

    groups.set(base, (groups.get(base) ?? new Map()).set(form, text));
  }

  return groups;
};

const source = byBase(leaves(resources[DEFAULT_LOCALE].translation));

describe.each(LOCALES.filter(locale => locale !== DEFAULT_LOCALE))('%s', locale => {
  const target = byBase(leaves(resources[locale].translation));
  const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;

  it('translates every string, in every plural form the language has', () => {
    const missing = [...source].flatMap(([base, forms]) => (forms.has('')
      ? (target.get(base)?.has('') ? [] : [base])
      : categories.filter(form => !target.get(base)?.has(form)).map(form => `${base}_${form}`)));

    expect(missing).toEqual([]);
  });

  it('holds nothing the english no longer has', () => {
    expect([...target.keys()].filter(base => !source.has(base))).toEqual([]);
  });

  it('keeps every value and every tag of the sentence it translates', () => {
    const wrong = [...source].flatMap(([base, forms]) => {
      const english = [...forms.values()];
      const values = new Set(english.flatMap(text => [...valuesIn(text)]));
      const tags = new Set(english.flatMap(text => [...tagsIn(text)]));

      return [...(target.get(base) ?? new Map<string, string>())].filter(([, text]) => {
        const own = valuesIn(text);
        const ownTags = tagsIn(text);
        // a plural form may leave the number out ("одна буква"), and nothing else
        const stray = [...own].some(value => !values.has(value) && value !== 'count');
        const dropped = [...values].some(value => !own.has(value) && value !== 'count');

        const retagged = ownTags.size !== tags.size || [...tags].some(tag => !ownTags.has(tag));

        return stray || dropped || retagged;
      }).map(([form]) => (form ? `${base}_${form}` : base));
    });

    expect(wrong).toEqual([]);
  });

  it('answers in its own language', () => {
    expect(i18nFor(locale).language).toBe(locale);
  });
});
