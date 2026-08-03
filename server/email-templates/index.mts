// the lodash templates, compiled once at import.
//
// this used to read the files with fs.readFile and assign each template from the callback,
// which left every one of them undefined for the first tick or two of the process. the call
// sites guard with `?.`, so a request that arrived in that window sent no mail at all and said
// nothing about it. reading synchronously costs microseconds once and removes the window —
// which is also why the exported templates are no longer optional.
//
// `url` is what better-auth hands its callbacks: a link to its own endpoint, which verifies and
// then redirects. the older three build `<%= origin %>/verify?token=<%= token %>` themselves and
// belong to the /auth router; they go when it does.

import fs from 'node:fs';
import path from 'node:path';

import _ from 'lodash';

import type { EmailTemplates } from '../types.mts';

const compile = (name: string) => _.template(
  fs.readFileSync(path.join(import.meta.dirname, `${name}.html`), 'utf8'),
);

const templates: EmailTemplates = {
  // better-auth
  emailVerification: compile('email-verification'),
  passwordReset: compile('password-reset'),

  // the /auth router
  registration: compile('registration'),
  restoreAccess: compile('restore-access'),
  verifyEmail: compile('verify-email'),
};

export default templates;
