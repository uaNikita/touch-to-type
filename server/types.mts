// the vocabulary server/** shares. types only — the file emits nothing, so importing
// it for a value would give back an empty module and nobody does

import type { NextFunction, Request, Response } from 'express';

// mongoose 5's types describe a document as a bare `Document`: none of the schema's
// own paths are on it, and neither are the methods user.mts hangs off `methods`. this
// alias names that fact rather than scattering it — narrowing it means moving to
// mongoose 7+, where a model is generic over its schema
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MongoDoc = any;

// every route below /user, /text and /syllable sits behind passport, so req.user is
// a user document by the time a handler runs. it stays optional because express
// declares it that way — a handler demanding it would not be assignable to
// RequestHandler — and what this narrows is the type, from the empty Express.User
// that has none of a document's methods on it
export interface AuthedRequest extends Request {
  user?: MongoDoc;
}

export type AuthedHandler = (req: AuthedRequest, res: Response, next: NextFunction) => void;

// the better-auth equivalent, for everything under /api. `authUser` rather than `user` so the
// two stacks cannot be confused for one another while both are mounted — one carries a mongoose
// document keyed by an ObjectId, the other a row keyed by better-auth's string id, and a
// handler reaching for the wrong one has to say so out loud.
//
// optional for the same reason as above; controllers/api/authenticate.mts is what guarantees it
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

// express's own RequestHandler, named here so the two sit side by side. a handler
// that returns something is fine — express ignores it, and several return res.json
export type Handler = (req: Request, res: Response, next: NextFunction) => unknown;

// what an access token carries. jwt.verify hands back `string | JwtPayload`, so the
// one place that reads a token back asserts this shape onto it
export interface TokenPayload {
  id: string;
  clientId: string;
}

export type FieldErrors = Record<string, string>;

// lodash templates, compiled once from server/email-templates/*.html
export type EmailTemplate = (data?: Record<string, unknown>) => string;

// not optional: email-templates/index.mts compiles all of them synchronously at import, so
// there is no window in which one is missing. it used to read them asynchronously, and the
// `?.` at the call sites was covering for that
export interface EmailTemplates {
  // better-auth's two
  emailVerification: EmailTemplate;
  passwordReset: EmailTemplate;
  // the /auth router's three, retired with it
  registration: EmailTemplate;
  restoreAccess: EmailTemplate;
  verifyEmail: EmailTemplate;
}

// a field-level failure carries `errors` and no message; everything else carries a
// message and no `errors`. neither is required, and the client tolerates either
export interface APIErrorOptions {
  message?: string;
  status?: number;
  errors?: FieldErrors;
}
