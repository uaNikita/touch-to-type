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
//
// **layout.html is the chrome and the two others are only what is inside it.** the mark, the
// hairline, the footer and the dark-theme block are the same in every message we send, and
// written out per file they were two copies to keep in step — which is the drift the design
// system exists to prevent everywhere else in the tree. layout.txt is the same idea for the
// plain half.
//
// **every message is written twice, in .html and in .txt, and both are sent.** html alone is
// one more reason for a spam filter to hold a transactional mail, and the plain half is what
// a client that will not render markup falls back to. they are two files rather than one
// generated from the other because stripping tags produces something nobody wrote — and the
// wording is the same in both on purpose, so a sentence changed in one is a sentence to
// change in the other.

import fs from 'node:fs';
import path from 'node:path';

import _ from 'lodash';

import type { EmailTemplate, EmailTemplates } from '../types.mts';

// read from the project root rather than from beside this module, for the same reason config.mts
// does: this is bundled into build/server/assets/, where the template files are not
const directory = path.join(process.cwd(), 'server/email-templates');

const compile = (name: string, extension: string) => _.template(
  fs.readFileSync(path.join(directory, `${name}.${extension}`), 'utf8'),
);

const layouts = {
  html: compile('layout', 'html'),
  text: compile('layout', 'txt'),
};

// `title` is the <title> and the preheader — the line an inbox list shows beside the subject,
// which is otherwise whatever words the body happens to start with. it deliberately says
// something the subject does not, rather than repeating it back.
//
// the body goes in through `<%= %>`, which in lodash is the raw one; `<%- %>` escapes, and
// would put the markup on screen as text
const page = (name: string, title: string): EmailTemplate => {
  const html = compile(name, 'html');
  const text = compile(name, 'txt');

  return data => ({
    html: layouts.html({ title, body: html(data) }),
    text: layouts.text({ title, body: text(data) }),
  });
};

const templates: EmailTemplates = {
  emailVerification: page('email-verification', 'One link and your account is ready'),
  passwordReset: page('password-reset', 'Pick a new password and you are back in'),
};

export default templates;
