// opening the connection is this module's only job, done as a side effect of importing
// it. it used to sit in the body of index.mts, between the requires that had to follow
// it; under esm an import is hoisted, so the ordering is expressed by where index.mts
// lists this module instead — first, ahead of anything that compiles a model

import mongoose from 'mongoose';

import getConfig from './config.mts';

const mongoURI = (() => {
  const {
    username,
    password,
    host,
    port,
    name,
  } = getConfig('database');

  let credentials = '';

  if (username && password) {
    credentials = `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`;
  }

  return `mongodb://${credentials}${host}:${port}/${name}`;
})();

mongoose.Promise = global.Promise;

mongoose.connect(mongoURI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

mongoose.set('useCreateIndex', true);

mongoose.connection.on('error', () => {
  throw new Error(`unable to connect to database: ${mongoURI}`);
});
