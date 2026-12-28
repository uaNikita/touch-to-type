// compiled once at import and synchronously, so no request can arrive before the templates exist.
//
// layout.{html,txt} is the chrome, message.{html,txt} the body both messages use, button.html the
// one call to action, theme.mts the colours and the font stack, and words.mts every sentence, one
// set per locale.
//
// **every message is sent as html and as plain text.** html alone is one more reason for a spam
// filter to hold it, and the plain half is written rather than stripped out of the markup

import fs from 'node:fs';
import path from 'node:path';

import * as _ from 'lodash-es';

import { dark, font, light } from './theme.mts';
import { wordsFor } from './words.mts';

// a relative path rather than the `constants` alias, because node loads this file itself
import { site } from '../../constants/site.ts';
import { localeOf } from '../../utils/locale.ts';

import type { EmailTemplate, EmailTemplates } from '../types.mts';

// from the project root, as in config.mts: this module is bundled into build/server/assets/, where
// the template files are not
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

// a mail has no page to read the language off, so it reads the link: better-auth carries the form's
// callbackURL in it, and every form hands over a path in its locale. without one it is english
const localeOfLink = (url: string) => {
  const link = new URL(url);

  return localeOf(new URL(link.searchParams.get('callbackURL') ?? '/', link).pathname);
};

// `title` is the <title> and the preheader, the line an inbox list shows beside the subject, so it
// says something the subject does not.
//
// the body goes in through `<%= %>`, which in lodash is the raw one; `<%- %>` escapes, and would
// put the markup on screen as text
const page = (message: keyof EmailTemplates): EmailTemplate => ({ url }) => {
  const locale = localeOfLink(url);
  const words = wordsFor(locale, message);
  const { subject, title, footer } = words;
  const data = { url, words };

  // a function, because only the message knows what the button reads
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
