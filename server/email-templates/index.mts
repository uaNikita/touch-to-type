// the lodash templates, compiled once at import and synchronously, so no request can arrive
// before they exist. `url` is what better-auth hands its callbacks: a link to its own endpoint,
// which verifies and then redirects.
//
// **what every message shares is written once:** layout.{html,txt} is the chrome — the mark, the
// hairline, the footer and the dark-theme block; button.html is the one call to action, reaching
// a body as a *function* because only the caller knows the label; theme.mts is the colours and
// the font stack; and message.{html,txt} is the body both messages use — the closing note is the
// verification's alone.
//
// **every message is sent as html and as plain text.** html alone is one more reason for a spam
// filter to hold a transactional mail, and the plain half is written rather than stripped out of
// the markup, since stripping tags produces something nobody wrote. neither holds a sentence: the
// words are words.mts's, one set per locale.

import fs from 'node:fs';
import path from 'node:path';

import * as _ from 'lodash-es';

import { dark, font, light } from './theme.mts';
import { wordsFor } from './words.mts';

// the app's name, from the one place it is written down. a relative path rather than the
// `constants` alias, because node loads this half of server/** itself and nothing rewrites
// the prefix for it
import { site } from '../../constants/site.ts';
import { localeOf } from '../../utils/locale.ts';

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

const body = {
  html: compile('message', 'html'),
  text: compile('message', 'txt'),
};

const buttonMarkup = compile('button', 'html');

// what every html template can read, whatever it is drawing
const style = { light, dark, font };

// which language to write in. a mail has no page to read it off, so it reads the link: better-auth
// carries the form's callbackURL in it, and every form hands over a path in its own locale — so
// the mail is in the language of the page that asked for it, and a link with none is english
const localeOfLink = (url: string) => {
  const link = new URL(url);

  return localeOf(new URL(link.searchParams.get('callbackURL') ?? '/', link).pathname);
};

// `title` is the <title> and the preheader — the line an inbox list shows beside the subject,
// which is otherwise whatever words the body happens to start with. it deliberately says
// something the subject does not, rather than repeating it back.
//
// the body goes in through `<%= %>`, which in lodash is the raw one; `<%- %>` escapes, and
// would put the markup on screen as text
const page = (message: keyof EmailTemplates): EmailTemplate => ({ url }) => {
  const locale = localeOfLink(url);
  const words = wordsFor(locale, message);
  const { subject, title, footer } = words;
  const data = { url, words };

  // the message says what the button reads; where it points is the same `url` the rest of
  // the mail links to, so the body never has to pass it back
  const button = ({ label }: { label: string }) => buttonMarkup({ ...style, ...data, label });

  const html = body.html({ ...style, ...data, button });

  return {
    subject,
    html: layouts.html({ ...style, locale, site, title, footer, body: html }),
    text: layouts.text({ site, title, footer, body: body.text(data) }),
  };
};

const templates: EmailTemplates = {
  emailVerification: page('emailVerification'),
  passwordReset: page('passwordReset'),
};

export default templates;
