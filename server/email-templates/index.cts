const _ = require('lodash');
const fs = require('fs');
const path = require('path');

import type { EmailTemplates, ReadFileCallback } from '../types.cts';

// filled asynchronously at startup, so a template is absent for the first tick or two
const exp: EmailTemplates = {};

const getPathToTmpl = (name: string) => path.join(__dirname, '../email-templates', `${name}.html`);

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

module.exports = exp;
