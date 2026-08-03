// the vocabulary server/** shares. types only — the file emits nothing, so requiring
// it at runtime would give back an empty object and nobody does

import type { NextFunction, Request, Response } from 'express';

// `require()` carries no type information under moduleResolution: bundler, so every
// module server/** reaches through it — mongoose included — arrives as `any`, and so
// does every document its models yield. this alias names that fact rather than
// scattering it; narrowing it means giving the models real generics first
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MongoDoc = any;

// every route below /user, /text and /syllable sits behind passport, so req.user is
// a user document rather than express's possibly-absent one
export interface AuthedRequest extends Request {
  user: MongoDoc;
}

export type AuthedHandler = (req: AuthedRequest, res: Response, next: NextFunction) => void;

// express's own RequestHandler, named here so the two sit side by side. a handler
// that returns something is fine — express ignores it, and several return res.json
export type Handler = (req: Request, res: Response, next: NextFunction) => unknown;

export type FieldErrors = Record<string, string>;

// lodash templates, compiled once from server/email-templates/*.html
export type EmailTemplate = (data?: Record<string, unknown>) => string;

export interface EmailTemplates {
  registration?: EmailTemplate;
  restoreAccess?: EmailTemplate;
  verifyEmail?: EmailTemplate;
}

export type ReadFileCallback = (err: NodeJS.ErrnoException | null, data: string) => void;

// a field-level failure carries `errors` and no message; everything else carries a
// message and no `errors`. neither is required, and the client tolerates either
export interface APIErrorOptions {
  message?: string;
  status?: number;
  errors?: FieldErrors;
}
