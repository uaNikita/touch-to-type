module.exports = {
  database: {
    host: 'localhost',
    port: 27017,
    name: 'ttt',
  },
  saltRounds: 5,
  secretKey: 'white cat',
  port: 5550,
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
