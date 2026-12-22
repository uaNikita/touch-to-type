import { createInstance, type i18n } from 'i18next';

import { DEFAULT_LOCALE, LOCALES, type Locale } from 'utils/locale';
import type { KeyboardName } from '../languages/types';

import en from './en.json';
import ru from './ru.json';
import de from './de.json';

// the short strings of the interface, one file per locale in i18next's own format: nested keys,
// {{name}} for a value, and a plural as one key per CLDR category (`_one`, `_few`, `_many`,
// `_other`) — which a translator or a translation service can open without knowing react.
// english is the source: every other file must hold the same keys, which index.test.ts checks.
// long pages are not here at all — /help and /privacy are written per locale, since a page of
// prose with links and figures inside it, translated key by key, reads like it. /guide is here,
// because its cards are two to four plain lines each
export const resources = {
  en: { translation: en },
  ru: { translation: ru },
  de: { translation: de },
} satisfies Record<Locale, { translation: object }>;

// one instance per locale, built once and never switched. a render answers in the locale of
// its url, and on the server an instance is shared by every request in flight — one whose
// language changed under a render would answer somebody else in the wrong one. the resources
// are bundled, so init is synchronous and nothing ever suspends waiting for a file
const instances = Object.fromEntries(LOCALES.map(locale => {
  const instance = createInstance();

  instance.init({
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    resources,
    initAsync: false,
    // react escapes what it renders; escaping here as well would print &amp; on the page
    interpolation: { escapeValue: false },
  });

  return [locale, instance];
})) as Record<Locale, i18n>;

export const i18nFor = (locale: Locale) => instances[locale];

// what Intl is asked for. the english here is british — "practise", "full stop" — and a list of
// three then has no comma before its "and"
const INTL: Record<Locale, string> = { en: 'en-GB', ru: 'ru', de: 'de-DE' };

export const listOf = (locale: Locale, items: string[]) => (
  new Intl.ListFormat(INTL[locale], { type: 'conjunction' }).format(items)
);

// a figure to so many places, with the locale's own decimal mark: 97.50 in english, 97,50 in
// russian. no grouping, since a figure on a tile is never large enough to want it
export const fixed = (locale: Locale, value: number, digits: number) => value.toLocaleString(
  INTL[locale],
  { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false },
);

// a day as a reader writes it: 8 December 2026, 8 декабря 2026 г.
export const dateOf = (locale: Locale, date: Date) => date.toLocaleDateString(
  INTL[locale],
  { day: 'numeric', month: 'long', year: 'numeric' },
);

// the unit a speed is read out in. russian tutors count characters a minute, and german schools
// count Anschläge a minute, which is the same figure. somebody used to either would read words a
// minute as a fifth of their speed. every run is still kept in wpm
export const SPEED_UNIT: Record<Locale, 'wpm' | 'cpm'> = { en: 'wpm', ru: 'cpm', de: 'cpm' };

// the layout a visitor is handed before they have chosen one, and so the Learn course they start
// on: somebody who opened /ru came to type russian. only a default — a layout the visitor picked
// is in their cookie, and an account's is in its settings, and both are laid over this
export const DEFAULT_KEYBOARD: Record<Locale, KeyboardName> = {
  en: 'english', ru: 'russian', de: 'german',
};
