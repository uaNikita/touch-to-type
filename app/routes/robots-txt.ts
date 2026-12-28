import config from '../../server/config.mts';

// generated rather than a file in public/, so that one config key decides it. closed by default,
// since a forgotten environment variable must not open the site by accident. a route rather than
// express middleware because the route tree is what answers a url: express would have to sit ahead
// of vite's middleware to win.
//
// the sitemap is named only when the site is open, and only when there is an origin to name it by:
// the line has to be an absolute url
export const loader = () => {
  const publicUrl = config.publicUrl;

  const body = config.allowIndexing
    ? `User-agent: *\nAllow: /\n${publicUrl ? `\nSitemap: ${publicUrl}/sitemap.xml\n` : ''}`
    : 'User-agent: *\nDisallow: /\n';

  return new Response(body, { headers: { 'Content-Type': 'text/plain' } });
};
