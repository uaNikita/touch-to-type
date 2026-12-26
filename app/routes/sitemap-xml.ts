import { OFFERED, localePath } from 'utils/locale';

import getConfig from '../../server/config.mts';

// the pages worth arriving at from a search: the three modes, and the three pages written to
// be read. the rest is behind an account, a form or a redirect, and the settings are reached from
// the gear beside the line far more than from anywhere else. a page added to the header belongs
// here too. each is listed once per language the site offers, and the pages themselves say
// which copies belong together (`pageMeta`'s alternates)
const PATHS = ['/', '/practice', '/race', '/guide', '/help', '/privacy'];

// generated for the reason robots.txt is: the origin is a deployment fact. it is served whether
// or not the site is open, since it lists nothing a crawler could not find by following links —
// robots.txt is what opens the site, and it points here only once it does
export const loader = () => {
  const publicUrl = getConfig('publicUrl');

  // every <loc> has to be absolute, and an unset PUBLIC_URL is no origin to build one from
  if (!publicUrl) {
    return new Response('Not found', { status: 404 });
  }

  const urls = OFFERED.flatMap(locale => PATHS.map(path => (
    `  <url><loc>${publicUrl}${localePath(locale, path)}</loc></url>`
  )));

  return new Response(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>',
      '',
    ].join('\n'),

    { headers: { 'Content-Type': 'application/xml' } },
  );
};
