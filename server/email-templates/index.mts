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
// **three things are written once and used by every message, and each was a duplication
// before:**
//
// - **layout.html is the chrome** — the mark, the hairline, the footer and the dark-theme
//   block, which are the same in every message we send. layout.txt is the same idea for the
//   plain half.
// - **button.html is the one call to action**, which the two messages had a copy of each,
//   including the `<td>`-carries-the-border trick Outlook needs. it reaches a body template as
//   a *function* rather than as markup, because only the caller knows the label — the link is
//   already in hand here.
// - **theme.mts is the colours and the font stack.** they were literals in the markup, forty-one
//   hexes and seven copies of the font stack across three files, under a comment telling the
//   next person to grep for them. now every template is handed `light`, `dark` and `font`.
//
// **every message is written twice, in .html and in .txt, and both are sent.** html alone is
// one more reason for a spam filter to hold a transactional mail, and the plain half is what
// a client that will not render markup falls back to. they are two files rather than one
// generated from the other because stripping tags produces something nobody wrote — and the
// wording is the same in both on purpose, so a sentence changed in one is a sentence to
// change in the other. the plain half is handed no theme for the obvious reason.

import fs from 'node:fs';
import path from 'node:path';

import _ from 'lodash';

import { dark, font, light } from './theme.mts';

// the app's name, from the one place it is written down. a relative path rather than the
// `constants` alias, because node loads this half of server/** itself and nothing rewrites
// the prefix for it
import { site } from '../../constants/meta.ts';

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

const buttonMarkup = compile('button', 'html');

// what every html template can read, whatever it is drawing
const style = { light, dark, font };

// `title` is the <title> and the preheader — the line an inbox list shows beside the subject,
// which is otherwise whatever words the body happens to start with. it deliberately says
// something the subject does not, rather than repeating it back.
//
// the body goes in through `<%= %>`, which in lodash is the raw one; `<%- %>` escapes, and
// would put the markup on screen as text
const page = (name: string, title: string): EmailTemplate => {
  const html = compile(name, 'html');
  const text = compile(name, 'txt');

  return (data = {}) => {
    // the message says what the button reads; where it points is the same `url` the rest of
    // the mail links to, so the body never has to pass it back
    const button = ({ label }: { label: string }) => buttonMarkup({ ...style, ...data, label });

    return {
      html: layouts.html({ ...style, site, title, body: html({ ...style, ...data, button }) }),
      text: layouts.text({ site, title, body: text(data) }),
    };
  };
};

const templates: EmailTemplates = {
  emailVerification: page('email-verification', 'One link and your account is ready'),
  passwordReset: page('password-reset', 'Pick a new password and you are back in'),
};

export default templates;
