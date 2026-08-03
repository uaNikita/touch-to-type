import fs from 'node:fs';
import path from 'node:path';

import _ from 'lodash';

import type { EmailTemplates, ReadFileCallback } from '../types.mts';

// filled asynchronously at startup, so a template is absent for the first tick or two
const exp: EmailTemplates = {};

const getPathToTmpl = (name: string) => path.join(import.meta.dirname, `${name}.html`);

const registration: ReadFileCallback = (err, data) => {
  if (err) throw err;

  exp.registration = _.template(data);
};

const restoreAccess: ReadFileCallback = (err, data) => {
  if (err) throw err;

  exp.restoreAccess = _.template(data);
};

const verifyEmail: ReadFileCallback = (err, data) => {
  if (err) throw err;

  exp.verifyEmail = _.template(data);
};

fs.readFile(getPathToTmpl('registration'), 'utf8', registration);
fs.readFile(getPathToTmpl('restore-access'), 'utf8', restoreAccess);
fs.readFile(getPathToTmpl('verify-email'), 'utf8', verifyEmail);

export default exp;
