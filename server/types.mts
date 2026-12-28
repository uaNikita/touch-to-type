// the vocabulary server/** shares. types only, so there is no value to import from here

import type { NextFunction, Request, Response } from 'express';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  bio?: string | null;
  avatar?: string | null;
}

// `authUser` rather than `user`, which express declares itself. optional, because a handler
// demanding it would not be assignable to RequestHandler: controllers/api/authenticate.mts
// guarantees it
export interface SessionRequest extends Request {
  authUser?: SessionUser;
}

export type SessionHandler = (
  req: SessionRequest,
  res: Response,
  next: NextFunction,
) => unknown;

export type FieldErrors = Record<string, string>;

// the same words twice, since mail sent as html alone gives a spam filter one more reason to hold
// it. the names are nodemailer's, so a call site can spread this straight into it
interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

// `url` is the link better-auth hands its callbacks, and the language is read off it
export type EmailTemplate = (data: { url: string }) => EmailContent;

export interface EmailTemplates {
  emailVerification: EmailTemplate;
  passwordReset: EmailTemplate;
}

// a field-level failure carries `errors` and no message; everything else is the other way round
export interface APIErrorOptions {
  message?: string;
  status?: number;
  errors?: FieldErrors;
}
