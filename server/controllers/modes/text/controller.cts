const { status: httpStatus } = require('http-status');

import type { AuthedHandler, MongoDoc } from '../../../types.cts';

const add: AuthedHandler = (req, res, next) => {
  const {
    user,
    body: {
      id,
      text,
      select,
    },
  } = req;

  const entity = {
    id,
    typed: '',
    last: text,
  };

  const pathToTextMode = 'modes.text';

  const indexToSet = user.get(`${pathToTextMode}.entities`).length;

  user.set(`${pathToTextMode}.entities.${indexToSet}`, entity);

  if (select) {
    user.set(`${pathToTextMode}.selectedId`, entity.id);
  }

  user.save()
    .then(() => res.json(httpStatus[200]))
    .catch((e: Error) => next(e));
};

const update: AuthedHandler = (req, res, next) => {
  const {
    user,
    body,
    params,
  } = req;

  const id = parseInt(String(params.id), 10);

  const selectText = () => user.set('modes.text.selectedId', id);
  const pathToEntites = 'modes.text.entities';
  const index = user.get(pathToEntites).findIndex((item: MongoDoc) => item.id === id);
  const entityPath = `modes.text.entities.${index}`;
  const entity = user.get(entityPath);

  switch (body.action) {
    case 'select':
      selectText();
      break;

    case 'refresh':
      user.set(`${entityPath}.last`, entity.typed + entity.last);
      user.set(`${entityPath}.typed`, '');

      break;

    case 'change-text':
      user.set(`${entityPath}.last`, body.text);
      user.set(`${entityPath}.typed`, '');

      if (body.select) {
        selectText();
      }
      break;

    case 'type': {
      const text = entity.typed + entity.last;
      const slicePoint = body.typed;

      user.set(`${entityPath}.typed`, text.slice(0, slicePoint));
      user.set(`${entityPath}.last`, text.slice(slicePoint));
      break;
    }

    default:
  }

  user.save()
    .then(() => res.json(httpStatus[200]))
    .catch((e: Error) => next(e));
};

const del: AuthedHandler = (req, res, next) => {
  const {
    user,
    params,
  } = req;

  const id = parseInt(String(params.id), 10);
  const pathToEntites = 'modes.text.entities';
  const entities = user.get(pathToEntites).filter((item: MongoDoc) => item.id !== id);

  user.set(pathToEntites, entities);

  user.save()
    .then(() => res.json(httpStatus[200]))
    .catch((e: Error) => next(e));
};

module.exports = {
  add,
  update,
  del,
};
