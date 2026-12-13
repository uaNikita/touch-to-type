import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE, LOCALES } from 'utils/locale';

import { i18nFor, resources } from '.';

// what a translation can get wrong without anything else noticing: a string never translated,
// which i18next quietly shows in english; a plural missing a form the language needs, so
// "5 урок" rather than "5 уроков"; a {{value}} or a <tag> renamed, so the number or the link
// silently drops out of the sentence; and a key left over after the english one went

// the suffixes i18next reads off a key: a plural form, an ordinal one (1st, 2nd — `_ordinal_one`),
// and a context, which is how a language with gender agrees an adjective with its noun
// (`swift_female`). a context form is a language's own business — english has none to require —
// so a locale may add one wherever english has the plain string, and is never asked for one
const SUFFIX = /_(?:((?:ordinal_)?(?:zero|one|two|few|many|other))|(male|female|neuter))$/;

const leaves = (node: object, prefix = ''): [string, string][] => Object.entries(node).flatMap(
  ([key, value]) => (typeof value === 'string'
    ? [[`${prefix}${key}`, value] as [string, string]]
    : leaves(value as object, `${prefix}${key}.`)),
);

const valuesIn = (text: string) => new Set([...text.matchAll(/\{\{\s*(\w+)/g)].map(m => m[1]));
const tagsIn = (text: string) => new Set([...text.matchAll(/<(\w+)>/g)].map(m => m[1]));

// every string of a locale grouped under its key without the suffix
const byBase = (strings: [string, string][]) => {
  const groups = new Map<string, Map<string, string>>();

  for (const [key, text] of strings) {
    const base = key.replace(SUFFIX, '');
    const match = SUFFIX.exec(key);
    const form = match ? (match[1] ?? `context:${match[2]}`) : '';

    groups.set(base, (groups.get(base) ?? new Map()).set(form, text));
  }

  return groups;
};

const source = byBase(leaves(resources[DEFAULT_LOCALE].translation));

describe.each(LOCALES.filter(locale => locale !== DEFAULT_LOCALE))('%s', locale => {
  const target = byBase(leaves(resources[locale].translation));
  const cardinal = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
  const ordinal = new Intl.PluralRules(locale, { type: 'ordinal' }).resolvedOptions()
    .pluralCategories.map(form => `ordinal_${form}`);

  // a plural form may leave the number out ("One letter") only where it can stand for nothing
  // but one. russian's `one` is 21 and 31 as well, so "одна буква" there would be wrong at 21
  const rules = new Intl.PluralRules(locale);
  const oneIsOnlyOne = [...Array(1000).keys()].every(n => n === 1 || rules.select(n) !== 'one');
  const mayDrop = (value: string, form: string) => value === 'count' && form === 'one' && oneIsOnlyOne;

  // what a key has to have in this language: its plain string, or every plural form the language
  // names — cardinal or ordinal, whichever the english is
  const formsFor = (english: Map<string, string>) => {
    if (english.has('')) {
      return [''];
    }

    return [...english.keys()].some(form => form.startsWith('ordinal_')) ? ordinal : cardinal;
  };

  it('translates every string, in every plural form the language has', () => {
    const missing = [...source].flatMap(([base, forms]) => formsFor(forms)
      .filter(form => !target.get(base)?.has(form))
      .map(form => (form ? `${base}_${form}` : base)));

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

      return [...(target.get(base) ?? new Map<string, string>())].filter(([form, text]) => {
        const own = valuesIn(text);
        const ownTags = tagsIn(text);
        const stray = [...own].some(value => !values.has(value));
        const dropped = [...values].some(value => !own.has(value) && !mayDrop(value, form));

        const retagged = ownTags.size !== tags.size || [...tags].some(tag => !ownTags.has(tag));

        return stray || dropped || retagged;
      }).map(([form]) => (form ? `${base}_${form.replace('context:', '')}` : base));
    });

    expect(wrong).toEqual([]);
  });

  it('answers in its own language', () => {
    expect(i18nFor(locale).language).toBe(locale);
  });
});
