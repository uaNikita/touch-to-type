import { status as httpStatus } from 'http-status';
import passport from 'passport';
import { ExtractJwt, Strategy as JWTStrategy } from 'passport-jwt';
import { Strategy as LocalStrategy } from 'passport-local';

import getConfig from './config.mts';
import User from './models/user.mts';
import APIError from './utils/APIError.mts';

import type { Application } from 'express';
import type { MongoDoc } from './types.mts';

const setupPassport = (app: Application) => {
  app.use(passport.initialize());

  // no serializeUser/deserializeUser: both are only ever called through a session,
  // and every route authenticates with session: false

  passport.use(new LocalStrategy({
    usernameField: 'email',
    passwordField: 'password',
    session: false,
  }, (email, password, done) => {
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
    secretOrKey: getConfig('secretKey'),
  }, (payload: { id: string }, cb) => {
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

export default setupPassport;
