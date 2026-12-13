// the vocabulary server/** shares. types only — the file emits nothing, so importing
// it for a value would give back an empty module and nobody does

import type { NextFunction, Request, Response } from 'express';

// every route below /api sits behind a better-auth session, so `authUser` is an account by
// the time a handler runs. it stays optional because express declares `user` that way and this
// follows suit — a handler demanding it would not be assignable to RequestHandler — and
// controllers/api/authenticate.mts is what actually guarantees it.
//
// `authUser` rather than `user` because passport used to own `req.user`, and while both stacks
// were mounted a handler reaching for the wrong one had to say so out loud. the name stays now
// that passport is gone: express still declares `user`, and this one is ours
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  bio?: string | null;
}

export interface SessionRequest extends Request {
  authUser?: SessionUser;
}

export type SessionHandler = (
  req: SessionRequest,
  res: Response,
  next: NextFunction,
) => unknown;

export type FieldErrors = Record<string, string>;

// what one message is: the same words twice, because a transactional mail sent as html
// alone is a mail a spam filter has one more reason to hold — and nodemailer wants the
// subject and both halves under exactly these names, so a call site can spread this
// straight into it
export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

// lodash templates, compiled once from server/email-templates/*.{html,txt}. `url` is the link
// better-auth hands its callbacks, and the language is read off it
export type EmailTemplate = (data: { url: string }) => EmailContent;

// not optional: email-templates/index.mts compiles both of them synchronously at import, so
// there is no window in which one is missing. it used to read them asynchronously, and the
// `?.` at the call sites was covering for that.
//
// two, not five — registration, restore-access and verify-email belonged to the /auth router
// and went with it
export interface EmailTemplates {
  emailVerification: EmailTemplate;
  passwordReset: EmailTemplate;
}

// a field-level failure carries `errors` and no message; everything else carries a
// message and no `errors`. neither is required, and the client tolerates either
export interface APIErrorOptions {
  message?: string;
  status?: number;
  errors?: FieldErrors;
}
