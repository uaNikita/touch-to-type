const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('config');
const { status: httpStatus } = require('http-status');

const emailTemplates = require('../../email-templates/index.cts');
const transporter = require('../../utils/transporter.cts');
const getRandomPassword = require('../../utils/getRandomPassword.cts');

const APIError = require('../../utils/APIError.cts');
const User = require('../../models/user.cts');
const Verification = require('../../models/verification.cts');
const Client = require('../../models/client.cts');

import type { SendMailOptions } from 'nodemailer';
import type { AuthedHandler, Handler, MongoDoc } from '../../types.cts';

interface TokenPayload {
  id: string;
  clientId: string;
}

const generateAccessToken = (obj: TokenPayload) => jwt.sign(
  obj,
  config.get('secretKey'),
  { expiresIn: config.get('accessTokenLiveTime') },
);

const generateTokenWithId = (clientId: string) => clientId.toString() + crypto.randomBytes(40).toString('hex');

const createClient = (userId: string) => {
  const client = new Client({
    user: userId,
  });

  client.set('token', generateTokenWithId(client.get('id')));

  return client.save();
};

// the callback form runs on nodemailer's own stack, so an APIError thrown from inside
// it escapes the promise chain and reaches process as an uncaught exception — a dead
// smtp login took the whole server down instead of answering 503. awaiting the promise
// puts the error back where the shared .catch(next) already waits for it
const sendMail = (mailOptions: SendMailOptions) => (
  transporter
    .sendMail(mailOptions)
    .catch(() => {
      throw new APIError({
        message: 'We can not verify your email now. Please try again later.',
        status: httpStatus.SERVICE_UNAVAILABLE,
      });
    })
);

const login: AuthedHandler = (req, res) => {
  const {
    user,
  } = req;

  if (!user.get('active')) {
    throw new APIError({
      message: 'Your account is not active',
      status: httpStatus.FORBIDDEN,
    });
  }

  return createClient(user.get('id'))
    .then((client: MongoDoc) => {
      res.json({
        refreshToken: client.get('token'),
        accessToken: generateAccessToken({
          id: user.get('id'),
          clientId: client.get('id'),
        }),
        ...user.toObject(),
      });
    });
};

const logout: Handler = (req, res, next) => (
  Client
    .deleteOne({ token: req.body.token })
    .exec()
    .then(({ n }: { n: number }) => {
      if (n) {
        return res.json(httpStatus[200]);
      }

      throw new APIError({
        message: httpStatus['404'],
        status: httpStatus.NOT_FOUND,
      });
    })
    .catch((e: Error) => next(e))
);

const signUp: Handler = (req, res, next) => {
  const { email } = req.body;

  User
    .findOne({ email })
    .exec()
    .then((existedUser: MongoDoc) => {
      if (existedUser) {
        throw new APIError({
          errors: {
            email: 'Email is already taken',
          },
          status: httpStatus.CONFLICT,
        });
      }

      const password = getRandomPassword();

      const user = new User({
        email,
        password,
      });

      const verification = new Verification({
        user,
        type: 'email',
      });

      verification.token = verification.get('id') + crypto.randomBytes(40).toString('hex');

      return Promise.all([verification.save(), user.save()])
        .then(([verif]: MongoDoc[]) => {
          const mailOptions = {
            from: config.get('mail.from'),
            to: email,
            subject: 'Account registration',
            html: emailTemplates.registration({
              origin: req.get('origin'),
              token: verif.get('token'),
              password,
            }),
          };

          return sendMail(mailOptions).then(() => res.json(httpStatus[200]));
        });
    })
    .catch((e: Error) => next(e));
};

const verifyEmail: Handler = (req, res, next) => {
  const { email } = req.body;

  User.findOne({ email }).exec()
    .then((user: MongoDoc) => {
      if (user) {
        const verification = new Verification({
          user,
          type: 'email',
        });

        verification.set('token', verification.get('id') + crypto.randomBytes(40).toString('hex'));

        return verification.save()
          .then((verif: MongoDoc) => {
            const mailOptions = {
              from: config.get('mail.from'),
              to: email,
              subject: 'Email verification',
              html: emailTemplates.verifyEmail({
                origin: req.get('origin'),
                token: verif.get('token'),
              }),
            };

            return sendMail(mailOptions).then(() => res.json(httpStatus[200]));
          });
      }

      throw new APIError({
        message: httpStatus['404'],
        status: httpStatus.NOT_FOUND,
      });
    })
    .catch((e: Error) => next(e));
};

const restoreAccess: Handler = (req, res, next) => {
  const { email } = req.body;

  User.findOne({ email }).exec()
    .then((user: MongoDoc) => {
      if (user) {
        const password = getRandomPassword();

        user.set('newPassword', password);

        const verification = new Verification({
          user,
          type: 'password-reset',
        });

        verification.set('token', verification.get('id') + crypto.randomBytes(40).toString('hex'));

        return Promise.all([verification.save(), user.save()])
          .then(([verif]: MongoDoc[]) => {
            const mailOptions = {
              from: config.get('mail.from'),
              to: email,
              subject: 'Restore access',
              html: emailTemplates.restoreAccess({
                origin: req.get('origin'),
                token: verif.get('token'),
                password,
              }),
            };

            return sendMail(mailOptions).then(() => res.json(httpStatus[200]));
          });
      }

      throw new APIError({
        message: httpStatus['404'],
        status: httpStatus.NOT_FOUND,
      });
    })
    .catch((e: Error) => next(e));
};

const getTokens: Handler = (req, res, next) => {
  const { token } = req.body;

  Client.findOne({ token })
    .exec()
    .then((client: MongoDoc) => {
      if (client) {
        client.set('token', generateTokenWithId(client.get('id')));

        return client.save()
          .then(() => res.json({
            refresh: client.get('token'),
            access: generateAccessToken({
              id: client.get('user').toString(),
              clientId: client.get('id'),
            }),
          }));
      }

      throw new APIError({
        message: httpStatus['401'],
        status: httpStatus.UNAUTHORIZED,
      });
    })
    .catch((e: Error) => next(e));
};

const getUserData: AuthedHandler = (req, res, next) => (
  User
    .findById(req.user.id)
    .exec()
    .then((user: MongoDoc) => {
      if (user) {
        res.json(user.toObject());
      }
      else {
        throw new APIError({
          message: 'No such user exists',
          status: httpStatus.CONFLICT,
        });
      }
    })
    .catch((e: Error) => next(e))
);

const verifyToken: Handler = (req, res, next) => (
  Verification
    .findOne({
      token: req.body.token,
    })
    .populate('user')
    .exec()
    .then((verification: MongoDoc) => {
      if (verification) {
        const type = verification.get('type');
        const user = verification.get('user');

        switch (type) {
          case 'email':
            user.set('active', true);
            break;

          case 'password-reset':
            user.set('password', user.get('newPassword'));
            user.set('newPassword', undefined);
            break;

          default:
        }

        return Promise
          .all([
            createClient(user.get('id')),
            user.save(),
            verification.remove(),
          ])
          .then(([client]: MongoDoc[]) => res.json({
            type,
            refreshToken: client.get('token'),
            accessToken: generateAccessToken({
              id: user.get('id'),
              clientId: client.get('id'),
            }),
            ...user.toObject(),
          }));
      }

      throw new APIError({
        message: httpStatus['404'],
        status: httpStatus.NOT_FOUND,
      });
    })
    .catch((e: Error) => next(e))
);

module.exports = {
  signUp,
  verifyEmail,
  restoreAccess,
  login,
  logout,
  getTokens,
  getUserData,
  verifyToken,
};
