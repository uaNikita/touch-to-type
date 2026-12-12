import { createInstance, type i18n } from 'i18next';

import { DEFAULT_LOCALE, LOCALES, type Locale } from 'utils/locale';

import en from './en.json';
import ru from './ru.json';

// the short strings of the interface, one file per locale in i18next's own format: nested keys,
// {{name}} for a value, and a plural as one key per CLDR category (`_one`, `_few`, `_many`,
// `_other`) — which a translator or a translation service can open without knowing react.
// english is the source: every other file must hold the same keys, which index.test.ts checks.
// long pages are not here at all — /help, /guide and /privacy are written per locale, since a
// page of prose translated key by key reads like it
export const resources = {
  en: { translation: en },
  ru: { translation: ru },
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
