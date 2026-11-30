// the one way anything in this tree sends mail.
//
// never reach for transporter.sendMail(opts, cb): the callback form runs on nodemailer's own
// stack, so an APIError thrown from inside it escapes the promise chain and reaches process as
// an uncaught exception. a dead smtp login used to take the whole server down instead of
// answering 503. awaiting the promise puts the error back where a shared .catch(next) — or
// better-auth's own error handling — is already waiting for it.
//
// one message for both mails it sends — confirming an address and resetting a password — so it
// names neither: it used to say "we can not verify your email" over a failed reset too.

import { status as httpStatus } from 'http-status';

import APIError from './APIError.mts';
import log, { errorFields } from './log.mts';
import transporter from './transporter.mts';

import type { SendMailOptions } from 'nodemailer';

const sendMail = (mailOptions: SendMailOptions) => (
  transporter
    .sendMail(mailOptions)
    .catch(error => {
      // the visitor gets the 503 below and nothing more, so this is the only place the smtp
      // answer — a dead login, a refused recipient — is ever written down
      log.error('mail not sent', errorFields(error));

      throw new APIError({
        message: 'The email could not be sent just now. Try again in a few minutes.',
        status: httpStatus.SERVICE_UNAVAILABLE,
      });
    })
);

export default sendMail;
