// the one way anything in this tree sends mail.
//
// never transporter.sendMail(opts, cb): the callback runs on nodemailer's own stack, so an APIError
// thrown inside it escapes the promise chain, and a dead smtp login takes the whole server down
// instead of answering 503

import APIError from './APIError.mts';
import log, { errorFields } from './log.mts';
import transporter from './transporter.mts';

import type { SendMailOptions } from 'nodemailer';

const sendMail = (mailOptions: SendMailOptions) => (
  transporter
    .sendMail(mailOptions)
    .catch(error => {
      // the only place the smtp answer is written down: the visitor gets the 503 alone
      log.error('mail not sent', errorFields(error));

      throw new APIError({
        message: 'The email could not be sent just now. Try again in a few minutes.',
        status: 503,
      });
    })
);

export default sendMail;
