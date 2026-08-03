const { env } = process;

// the two ports arrive as strings, and server/config.mts declares both as numbers —
// which is what http.Server.listen takes and what the connection string interpolates
module.exports = {
  database: {
    host: env.dbhost,
    port: Number(env.dbport),
    username: env.dbuser,
    password: env.dbpassword,
  },
  secretKey: env.secretkey,
  port: Number(env.PORT),
  allowIndexing: env.ALLOW_INDEXING === '1',
  publicUrl: env.PUBLIC_URL || '',
};
