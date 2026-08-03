module.exports = {
  database: {
    host: 'localhost',
    port: 27017,
    name: 'ttt',
  },
  saltRounds: 5,
  secretKey: 'white cat',
  port: 5550,
  // the site is closed to crawlers until it is finished. false everywhere by
  // default on purpose: a forgotten environment variable must not open it
  allowIndexing: false,
  // the origin canonical and og:url are built from. empty means both are omitted
  // rather than emitted wrong, which is what an unset PUBLIC_URL gives on heroku
  publicUrl: 'http://localhost:5550',
  mail: {
    user: 'touchtotype@gmail.com',
    clientId: '***REMOVED***',
    clientSecret: '***REMOVED***',
    refreshToken: '***REMOVED***',
    from: 'Touch to type <touchtotype@gmail.com>',
  },
  accessTokenLiveTime: '15m',
  refreshTokenLiveTime: '30d',
};
