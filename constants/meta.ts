import type { MetaDescriptor } from 'react-router';

import { localeOf } from 'utils/locale';
import { i18nFor } from './i18n';
import type en from './i18n/en.json';
import { site } from './site';

// the sections that say something about themselves: a title and a description each, under
// `meta.pages` in the message files. react-router hands an ancestor's meta to a child that exports
// none, which is why /authorization/sign-out has no entry and gets its section's
export type Section = keyof typeof en.meta.pages;

// react-router hands `meta` the deepest match that exports one, and does not merge an ancestor's
// tags into it — so everything every page needs is built here rather than once in root.tsx
// the generated MetaArgs of every route, widened to the two fields this reads. its `matches` is
// a tuple whose tail is optional — a route deeper than the one being described may not be there
interface MetaContext {
  location: { pathname: string };
  matches: readonly ({ loaderData?: unknown } | undefined)[];
}

export const pageMeta = (
  { location, matches }: MetaContext,
  section: Section,
): MetaDescriptor[] => {
  // meta runs on the server and in the browser alike, with no tree to read a locale from — the
  // pathname it is handed is what says which language the page is in
  const { t } = i18nFor(localeOf(location.pathname));
  const title = t(`meta.pages.${section}.title`, { site });
  const description = t(`meta.pages.${section}.description`);

  // the public origin is a deployment fact, so it comes down from the root loader rather than
  // being built into the bundle. it is empty when PUBLIC_URL is unset in production, and then
  // canonical and og:url are left out rather than emitted with an undefined origin.
  //
  // og:image has to be absolute as well, so it rides on the same condition — and the large
  // card with it, since without a picture `summary_large_image` draws an empty frame. the
  // picture is public/og.png, one for every page; scripts/og-image.html is what it is drawn from
  const { publicUrl } = (matches[0]?.loaderData ?? {}) as { publicUrl?: string };

  return [
    { title },
    { name: 'description', content: description },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:site_name', content: site },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: publicUrl ? 'summary_large_image' : 'summary' },
    ...(publicUrl
      ? [
        { tagName: 'link' as const, rel: 'canonical', href: publicUrl + location.pathname },
        { property: 'og:url', content: publicUrl + location.pathname },
        { property: 'og:image', content: `${publicUrl}/og.png` },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: t('meta.imageAlt', { site }) },
      ]
      : []),
  ];
};
