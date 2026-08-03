// the one way anything in this tree sends mail.
//
// never reach for transporter.sendMail(opts, cb): the callback form runs on nodemailer's own
// stack, so an APIError thrown from inside it escapes the promise chain and reaches process as
// an uncaught exception. a dead smtp login used to take the whole server down instead of
// answering 503. awaiting the promise puts the error back where a shared .catch(next) — or
// better-auth's own error handling — is already waiting for it.
//
// this lived in controllers/auth/controller.mts until better-auth needed it too, and that
// file is on its way out.

import { status as httpStatus } from 'http-status';

import APIError from './APIError.mts';
import transporter from './transporter.mts';

import type { SendMailOptions } from 'nodemailer';

const sendMail = (mailOptions: SendMailOptions) => (
  transporter
    .sendMail(mailOptions)
    .catch(() => {
      throw new APIError({
        message: 'We can not verify your email now. Please try again later.',
        status: httpStatus.SERVICE_UNAVAILABLE,
      });
    })
);

export default sendMail;
