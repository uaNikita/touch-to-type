const passport = require('passport');
const { Strategy: LocalStrategy } = require('passport-local');
const { Strategy: JWTStrategy, ExtractJwt } = require('passport-jwt');
const config = require('config');
const { status: httpStatus } = require('http-status');

const User = require('./models/user');
const APIError = require('./utils/APIError');

module.exports = app => {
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
      .then(user => {
        if (user) {
          user.validPassword(password)
            .then(valid => {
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
  }, (payload, cb) => {
    User.findById(payload.id)
      .exec()
      .then(user => {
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
