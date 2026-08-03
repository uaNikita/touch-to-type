import { status as httpStatus } from 'http-status';

import Client from '../../models/client.mts';
import Statistic from '../../models/statistic.mts';
import Verification from '../../models/verification.mts';
import APIError from '../../utils/APIError.mts';

import type { AuthedHandler, MongoDoc } from '../../types.mts';

export const getData: AuthedHandler = (req, res, next) => {
  const {
    user,
  } = req;

  Statistic.find({ user: user.get('id') }).exec()
    .then((statistic: MongoDoc[]) => {
      const data = user.toObject();

      if (statistic) {
        data.statistic = statistic;
      }

      res.json(data);
    })
    .catch((e: Error) => next(e));
};

export const changePassword: AuthedHandler = (req, res, next) => {
  const {
    user,
    body: {
      old_password: oldPassword,
      new_password: newPassword,
    },
  } = req;

  user.validPassword(oldPassword)
    .then((valid: boolean) => {
      if (valid) {
        user.set('password', newPassword);

        return user.save();
      }

      throw new APIError({
        message: 'test',
        errors: {
          old_password: 'Incorrect password',
        },
        status: httpStatus.BAD_REQUEST,
      });
    })
    .then(() => res.json(httpStatus[200]))
    .catch((e: Error) => next(e));
};

export const statistic: AuthedHandler = (req, res, next) => {
  const {
    user,
    body,
  } = req;

  Statistic
    .findOne({
      user: user.get('id'),
      start: body.start,
    })
    .exec()
    .then((stats: MongoDoc) => {
      if (stats) {
        stats.set({
          ...body,
        });

        return stats.save();
      }

      // the schema is already strict: false; the second constructor argument is a
      // projection rather than a set of options, so passing one there did nothing
      return new Statistic({
        user: user.get('id'),
        ...body,
      }).save();
    })
    .then(() => res.json(httpStatus[200]))
    .catch((e: Error) => next(e));
};

export const deleteAccount: AuthedHandler = (req, res, next) => {
  const {
    user,
    body: {
      confirmNewPassword,
    },
  } = req;

  user.validPassword(confirmNewPassword)
    .then((valid: boolean) => {
      if (valid) {
        const userId = user.get('id');

        return Promise.all([
          Client.find({ user: userId }),
          Statistic.find({ user: userId }),
          Verification.find({ user: userId }),
        ]);
      }

      throw new APIError({
        errors: {
          confirmNewPassword: 'Incorrect password',
        },
        status: httpStatus.BAD_REQUEST,
      });
    })
    .then(([clients, statistics, verifications]: MongoDoc[][]) => {
      const modelsForRemoval = [user];

      if (clients) {
        clients.map((client: MongoDoc) => modelsForRemoval.push(client));
      }

      if (statistics) {
        statistics.map((stc: MongoDoc) => modelsForRemoval.push(stc));
      }

      if (verifications) {
        verifications.forEach((verification: MongoDoc) => modelsForRemoval.push(verification));
      }

      return Promise.all(modelsForRemoval.map((doc: MongoDoc) => doc.remove()));
    })
    .then(() => res.json(httpStatus[200]))
    .catch((e: Error) => next(e));
};

export const setSettings: AuthedHandler = (req, res, next) => {
  const {
    user,
    body,
  } = req;

  user.set(body);

  user.save()
    .then(() => res.json(httpStatus[200]))
    .catch((e: Error) => next(e));
};
