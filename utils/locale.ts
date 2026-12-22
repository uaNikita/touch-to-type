import { redirect } from 'react-router';

// the languages the interface is written in. a locale is not a typing language: somebody can
// read the app in english and learn the russian layout, which is `LanguageName`'s business.
//
// the url says which one a page is in — english at the root of the site, every other locale as a
// prefix in front of the same paths — so a search engine can index each, and a link someone
// shares opens in the language they read it in
export const LOCALES = ['en', 'ru', 'de'] as const;

export type Locale = typeof LOCALES[number];

export const DEFAULT_LOCALE: Locale = 'en';

// the locales the site offers: the footer's switcher lists only these, and a page in any other is
// served but kept out of search engines. a locale joins once its pages are written — until then
// they are the english ones under another prefix, which nobody should land on from a search
export const OFFERED: readonly Locale[] = ['en', 'ru', 'de'];

// each in its own language, since it is read by somebody looking for the one they can read
export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  ru: 'Русский',
  de: 'Deutsch',
};

const PREFIX = new RegExp(`^/(${LOCALES.filter(locale => locale !== DEFAULT_LOCALE).join('|')})(?=/|$|[?#])`);

export const localeOf = (pathname: string): Locale => (
  (PREFIX.exec(pathname)?.[1] as Locale | undefined) ?? DEFAULT_LOCALE
);

// the path with its locale taken off: '/ru/practice' → '/practice', '/ru' → '/'
export const barePath = (path: string) => {
  const bare = path.replace(PREFIX, '');

  return bare.startsWith('/') ? bare : `/${bare}`;
};

// an app path put in a locale: '/practice' → '/ru/practice', '/' → '/ru', '/#top' → '/ru#top'.
// anything not starting with a slash — another site, a mailto, a bare anchor — is left alone
export const localePath = (locale: Locale, path: string) => {
  if (locale === DEFAULT_LOCALE || !path.startsWith('/') || path.startsWith('//')) {
    return path;
  }

  return /^\/(?=$|[?#])/.test(path) ? `/${locale}${path.slice(1)}` : `/${locale}${path}`;
};

// a loader's redirect, kept in the locale the request came in
export const localeRedirect = (request: Request, path: string) => (
  redirect(localePath(localeOf(new URL(request.url).pathname), path))
);
