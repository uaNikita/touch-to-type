import type { MetaDescriptor } from 'react-router';

import {
  DEFAULT_LOCALE, OFFERED, barePath, localeOf, localePath,
} from 'utils/locale';
import type { Locale } from 'utils/locale';
import { i18nFor } from './i18n';
import type en from './i18n/en.json';
import { site } from './site';

// the sections that say something about themselves: a title and a description each, under
// `meta.pages` in the message files. react-router hands an ancestor's meta to a child that exports
// none, which is why /authorization/sign-out has no entry and gets its section's
export type Section = keyof typeof en.meta.pages;

// open graph names a locale by language and territory. the english is british, as the numbers
// are (`INTL` in constants/i18n)
const OG_LOCALES: Record<Locale, string> = { en: 'en_GB', ru: 'ru_RU', de: 'de_DE' };

// the generated MetaArgs of every route, widened to the two fields this reads. its `matches` is
// a tuple whose tail is optional — a route deeper than the one being described may not be there
interface MetaContext {
  location: { pathname: string };
  matches: readonly ({ loaderData?: unknown } | undefined)[];
}

// who the site is, in the vocabulary search engines read: the name a result is titled with
// instead of the bare domain, and the picture beside it. it belongs on the home page, and a
// search engine reads it off the root alone — the copies under the other locales repeat it
const identity = (origin: string): MetaDescriptor => ({
  'script:ld+json': {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: site,
        url: `${origin}/`,
        inLanguage: [...OFFERED],
        publisher: { '@id': `${origin}/#organization` },
      },
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: site,
        url: `${origin}/`,
        // a logo has to be 112px or more and read on white: the touch icon is both, being drawn
        // on the page's own ground
        logo: `${origin}/apple-touch-icon.png`,
      },
    ],
  },
});

// react-router hands `meta` the deepest match that exports one, and does not merge an ancestor's
// tags into it — so everything every page needs is built here rather than once in root.tsx
export const pageMeta = (
  { location, matches }: MetaContext,
  section: Section,
): MetaDescriptor[] => {
  // meta runs on the server and in the browser alike, with no tree to read a locale from — the
  // pathname it is handed is what says which language the page is in
  const locale = localeOf(location.pathname);
  const { t } = i18nFor(locale);
  const title = t(`meta.pages.${section}.title`, { site });
  const description = t(`meta.pages.${section}.description`);

  // the public origin is a deployment fact, so it comes down from the root loader rather than
  // being built into the bundle. it is empty when PUBLIC_URL is unset in production, and then
  // canonical and og:url are left out rather than emitted with an undefined origin.
  //
  // og:image has to be absolute as well, so it rides on the same condition — and the large
  // card with it, since without a picture `summary_large_image` draws an empty frame. the
  // picture is public/og-<locale>.png, one per language, drawn from scripts/og-image.html
  const { publicUrl } = (matches[0]?.loaderData ?? {}) as { publicUrl?: string };

  // the same page in every language the site offers, and which of them to show anybody whose
  // language is none of those. a search engine reads these to send a visitor to the copy they
  // can read rather than listing both — and they are absolute, so they ride with canonical
  const bare = barePath(location.pathname);
  const alternates = (origin: string) => [
    ...OFFERED.map(other => ({ hrefLang: other, href: origin + localePath(other, bare) })),
    { hrefLang: 'x-default', href: origin + localePath(DEFAULT_LOCALE, bare) },
  ];

  return [
    { title },
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:site_name', content: site },
    { property: 'og:type', content: 'website' },
    { property: 'og:locale', content: OG_LOCALES[locale] },
    ...OFFERED
      .filter(other => other !== locale)
      .map(other => ({ property: 'og:locale:alternate', content: OG_LOCALES[other] })),
    { name: 'twitter:card', content: publicUrl ? 'summary_large_image' : 'summary' },
    ...(publicUrl
      ? [
        { tagName: 'link' as const, rel: 'canonical', href: publicUrl + location.pathname },
        ...alternates(publicUrl).map(link => ({ tagName: 'link' as const, rel: 'alternate', ...link })),
        { property: 'og:url', content: publicUrl + location.pathname },
        { property: 'og:image', content: `${publicUrl}/og-${locale}.png` },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: t('meta.imageAlt', { site }) },
        ...(section === 'home' ? [identity(publicUrl)] : []),
      ]
      : []),
  ];
};
