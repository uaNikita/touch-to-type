// the lodash templates, compiled once at import.
//
// this used to read the files with fs.readFile and assign each template from the callback,
// which left every one of them undefined for the first tick or two of the process. the call
// sites guard with `?.`, so a request that arrived in that window sent no mail at all and said
// nothing about it. reading synchronously costs microseconds once and removes the window —
// which is also why the exported templates are no longer optional.
//
// `url` is what better-auth hands its callbacks: a link to its own endpoint, which verifies and
// then redirects. the three that built `<%= origin %>/verify?token=<%= token %>` themselves
// belonged to the /auth router and went with it.

import fs from 'node:fs';
import path from 'node:path';

import _ from 'lodash';

import type { EmailTemplates } from '../types.mts';

// read from the project root rather than from beside this module, for the same reason config.mts
// does: this is bundled into build/server/assets/, where the two html files are not
const directory = path.join(process.cwd(), 'server/email-templates');

const compile = (name: string) => _.template(
  fs.readFileSync(path.join(directory, `${name}.html`), 'utf8'),
);

const templates: EmailTemplates = {
  emailVerification: compile('email-verification'),
  passwordReset: compile('password-reset'),
};

export default templates;
