const { env } = process;

// the two ports arrive as strings, and server/config.mts declares both as numbers —
// which is what http.Server.listen takes and what pg's Pool is handed
module.exports = {
  database: {
    host: env.dbhost,
    port: Number(env.dbport),
    username: env.dbuser,
    password: env.dbpassword,
  },
  port: Number(env.PORT),
  allowIndexing: env.ALLOW_INDEXING === '1',
  publicUrl: env.PUBLIC_URL || '',
  analyticsToken: env.CLOUDFLARE_ANALYTICS_TOKEN || '',

  // which of the two to set is a fact about what the app is deployed behind, so both are read
  // from the environment rather than written down here. CLIENT_IP_HEADER is a header the
  // platform sets and overwrites — cf-connecting-ip, fly-client-ip, true-client-ip — and a
  // header a client could send for itself is worse here than none at all. TRUSTED_PROXIES is
  // the other way in: the addresses or CIDRs of the proxies themselves, which is what lets an
  // x-forwarded-for chain be walked from the right. server/index.mts says so on start-up when
  // neither is set, because the default is one shared bucket for the whole site
  clientIp: {
    header: env.CLIENT_IP_HEADER || '',

    trustedProxies: (env.TRUSTED_PROXIES || '')
      .split(',')
      .map(value => value.trim())
      .filter(Boolean),
  },
};
