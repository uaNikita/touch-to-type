import { redirect } from 'react-router';

import type { KeyboardName } from '../constants/languages/types';

// the languages the interface is written in. not a typing language: somebody can read the app in
// english and learn the russian layout, which is `LanguageName`'s business.
//
// the url says which one a page is in, english at the root and every other as a prefix, so that a
// search engine can index each and a shared link opens in the language it was read in
export const LOCALES = ['en', 'ru', 'de'] as const;

export type Locale = typeof LOCALES[number];

export const DEFAULT_LOCALE: Locale = 'en';

// the locales the site offers: the footer's switcher lists only these, and a page in any other is
// served but kept out of search engines. a locale joins once its pages are written; until then they
// are the english ones under another prefix
export const OFFERED: readonly Locale[] = ['en', 'ru', 'de'];

// each in its own language, for somebody looking for the one they can read
export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  ru: 'Русский',
  de: 'Deutsch',
};

// the layout a visitor is handed before they have chosen one, and so the Learn course they start
// on: somebody who opened /ru came to type russian. here rather than in constants/i18n because
// server/auth.mts reads it too, and node cannot load that module
export const DEFAULT_KEYBOARD: Record<Locale, KeyboardName> = {
  en: 'english', ru: 'russian', de: 'german',
};

const PREFIX = new RegExp(`^/(${LOCALES.filter(locale => locale !== DEFAULT_LOCALE).join('|')})(?=/|$|[?#])`);

export const localeOf = (pathname: string): Locale => (
  (PREFIX.exec(pathname)?.[1] as Locale | undefined) ?? DEFAULT_LOCALE
);

// '/ru/practice' → '/practice', '/ru' → '/'
export const barePath = (path: string) => {
  const bare = path.replace(PREFIX, '');

  return bare.startsWith('/') ? bare : `/${bare}`;
};

// '/practice' → '/ru/practice', '/' → '/ru', '/#top' → '/ru#top'. anything not starting with a
// slash is left alone: another site, a mailto, a bare anchor
export const localePath = (locale: Locale, path: string) => {
  if (locale === DEFAULT_LOCALE || !path.startsWith('/') || path.startsWith('//')) {
    return path;
  }

  return /^\/(?=$|[?#])/.test(path) ? `/${locale}${path.slice(1)}` : `/${locale}${path}`;
};

// kept in the locale the request came in
export const localeRedirect = (request: Request, path: string) => (
  redirect(localePath(localeOf(new URL(request.url).pathname), path))
);
