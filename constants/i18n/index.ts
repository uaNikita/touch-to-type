import { createInstance, type i18n } from 'i18next';

import { DEFAULT_LOCALE, LOCALES, type Locale } from 'utils/locale';

import en from './en.json';
import ru from './ru.json';
import de from './de.json';

// the short strings of the interface, one file per locale in i18next's own format, which a
// translator or a translation service can open without knowing react. english is the source: every
// other file must hold the same keys, which index.test.ts checks. long pages are not here: a page
// of prose translated key by key reads like it, so /help and /privacy are written per locale.
// /guide is here, because its cards are two to four plain lines each
export const resources = {
  en: { translation: en },
  ru: { translation: ru },
  de: { translation: de },
} satisfies Record<Locale, { translation: object }>;

// one instance per locale, never switched: on the server an instance is shared by every request in
// flight, and one whose language changed under a render would answer somebody else in the wrong
// one. the resources are bundled, so init is synchronous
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

// the english here is british, "practise" and "full stop", and a list of three then has
// no comma before its "and"
const INTL: Record<Locale, string> = { en: 'en-GB', ru: 'ru', de: 'de-DE' };

export const listOf = (locale: Locale, items: string[]) => (
  new Intl.ListFormat(INTL[locale], { type: 'conjunction' }).format(items)
);

// with the locale's own decimal mark: 97.50 in english, 97,50 in russian
export const fixed = (locale: Locale, value: number, digits: number) => value.toLocaleString(
  INTL[locale],
  { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false },
);

// 8 December 2026, 8 декабря 2026 г.
export const dateOf = (locale: Locale, date: Date) => date.toLocaleDateString(
  INTL[locale],
  { day: 'numeric', month: 'long', year: 'numeric' },
);

// the unit a speed is read out in until the visitor picks one. russian tutors count characters a
// minute, and german schools Anschläge a minute, which is the same figure: a reader used to either
// would take words a minute for a fifth of their speed. every run is still kept in wpm
export const SPEED_UNIT: Record<Locale, 'wpm' | 'cpm'> = { en: 'wpm', ru: 'cpm', de: 'cpm' };
