const passport = require('passport');
const { Strategy: LocalStrategy } = require('passport-local');
const { Strategy: JWTStrategy, ExtractJwt } = require('passport-jwt');
const config = require('config');
const { status: httpStatus } = require('http-status');

const User = require('./models/user.cts');
const APIError = require('./utils/APIError.cts');

import type { Application } from 'express';
import type { MongoDoc } from './types.cts';

// passport's own VerifyFunction types are unreachable here — the strategies arrive
// through require(), which carries none — so each verifier says its own shape
type Done = (err: Error | null, user?: MongoDoc) => void;

module.exports = (app: Application) => {
  app.use(passport.initialize());

  // no serializeUser/deserializeUser: both are only ever called through a session,
  // and every route authenticates with session: false

  passport.use(new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password',
    session: false,
  }, (email: string, password: string, done: Done) => {
    User.findOne({ email })
      .exec()
      .then((user: MongoDoc) => {
        if (user) {
          user.validPassword(password)
            .then((valid: boolean) => {
              if (valid) {
                done(null, user);
              }
              else {
                done(new APIError({
                  errors: {
                    password: 'Incorrect password',
                  },
                  status: httpStatus.BAD_REQUEST,
                }));
              }
            });
        }
        else {
          done(new APIError({
            errors: {
              email: 'Incorrect email',
            },
            status: httpStatus.BAD_REQUEST,
          }));
        }
      });
  }));

  passport.use(new JWTStrategy({
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    secretOrKey: config.get('secretKey'),
  }, (payload: { id: string }, cb: Done) => {
    User.findById(payload.id)
      .exec()
      .then((user: MongoDoc) => {
        if (user) {
          cb(null, user);
        }
        else {
          cb(new APIError({
            message: 'Something went wrong',
            status: httpStatus.BAD_REQUEST,
          }));
        }
      });
  }));
};
