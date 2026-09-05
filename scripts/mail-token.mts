// mints the refresh token server/utils/transporter.mts signs into gmail with:
// `npm run mail-token`. it is a script rather than a note in the readme because the token is
// not a one-off — google expires the refresh tokens of an app it still lists as "Testing"
// after seven days, so this gets run again, and it is run again whenever the client is
// reissued.
//
// the alternative is google's own OAuth Playground, which works and means pasting the client
// secret into somebody else's page. this asks google directly and the secret never leaves the
// machine.
//
// it deliberately does not write .env: the token is printed and you paste it, so the one file
// holding secrets stays something only a human has edited.
//
// node runs it itself, so the relative import names its extension and nothing here goes
// through an alias.

import http from 'node:http';

import getConfig from '../server/config.mts';

// gmail's smtp accepts XOAUTH2 against the full-mailbox scope alone. the narrower
// gmail.send is an api scope, and nodemailer speaks smtp
const SCOPE = 'https://mail.google.com/';

// has to match a redirect uri registered on the oauth client, character for character. 5551
// rather than the app's own 5550 so this can be run while the dev server is up
const REDIRECT = 'http://localhost:5551/oauth2callback';

const { user, clientId, clientSecret } = getConfig('mail');

if (!clientId || !clientSecret) {
  throw new Error(
    'MAIL_CLIENT_ID and MAIL_CLIENT_SECRET have to be in .env before google will answer.',
  );
}

// access_type=offline is what asks for a refresh token at all, and prompt=consent is what
// makes google mint a fresh one — without it a second run for an account that has already
// approved the app comes back with an access token and nothing else
const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
  client_id: clientId,
  redirect_uri: REDIRECT,
  response_type: 'code',
  scope: SCOPE,
  access_type: 'offline',
  prompt: 'consent',
  login_hint: user,
})}`;

const { pathname, port } = new URL(REDIRECT);

// google hands the code back by redirecting the browser, so something has to be listening for
// that one request. the server closes itself on it either way
const waitForCode = () => new Promise<string>((resolve, reject) => {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', REDIRECT);

    // a browser asks for /favicon.ico off its own bat, and answering that as the callback
    // would close the server before google's redirect ever arrived
    if (url.pathname !== pathname) {
      res.writeHead(404).end();
      return;
    }

    const { searchParams } = url;
    const code = searchParams.get('code');
    const error = searchParams.get('error');

    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(code ? 'Got it — close this tab and look at the terminal.' : `Google said: ${error}`);
    server.close();

    if (code) {
      resolve(code);
    }
    else {
      reject(new Error(error ?? 'the callback carried no code'));
    }
  });

  server.on('error', reject);
  server.listen(Number(port), () => {
    // eslint-disable-next-line no-console
    console.log(`Listening on ${REDIRECT}. Open this and approve as ${user}:\n\n${authUrl}\n`);
  });
});

const exchange = async (code: string) => {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: REDIRECT,
      grant_type: 'authorization_code',
    }),
  });

  const body = await response.json() as {
    refresh_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!body.refresh_token) {
    throw new Error(
      body.error_description ?? body.error ?? 'google answered without a refresh token',
    );
  }

  return body.refresh_token;
};

const refreshToken = await exchange(await waitForCode());

// eslint-disable-next-line no-console
console.log(`Put this in .env:\n\nMAIL_REFRESH_TOKEN=${refreshToken}\n`);
