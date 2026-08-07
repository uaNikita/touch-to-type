import getConfig from '../../server/config.mts';

// generated rather than a file in public/, so one config key decides it — closed by default in
// both config files, since a forgotten environment variable must not open the site by accident.
// it is a route rather than express middleware because the route tree is what answers a url now;
// express would have to sit ahead of vite's middleware to win, and vite serves public/, which
// has no robots.txt in it to lose to
export const loader = () => new Response(
  getConfig('allowIndexing')
    ? 'User-agent: *\nAllow: /\n'
    : 'User-agent: *\nDisallow: /\n',

  { headers: { 'Content-Type': 'text/plain' } },
);
