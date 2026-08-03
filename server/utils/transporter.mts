import nodemailer from 'nodemailer';

import getConfig from '../config.mts';

const {
  user, clientId, clientSecret, refreshToken,
} = getConfig('mail');

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: {
    type: 'OAuth2',
    user,
    clientId,
    clientSecret,
    refreshToken,
  },
});

export default transporter;
