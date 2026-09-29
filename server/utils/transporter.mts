import nodemailer from 'nodemailer';

import getConfig from '../config.mts';

const {
  user, clientId, clientSecret, refreshToken,
} = getConfig('mail');

// 587 with STARTTLS rather than 465: cloud hosts block outgoing 25 and 465 against spam, Hetzner
// by default. `secure: false` only means the connection starts in plain text; `requireTLS`
// refuses to send anything until it has been upgraded
const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 587,
  secure: false,
  requireTLS: true,
  auth: {
    type: 'OAuth2',
    user,
    clientId,
    clientSecret,
    refreshToken,
  },
});

export default transporter;
