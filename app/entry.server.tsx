// react-router's own entry, written out by `react-router reveal entry.server` for one change: the
// render carries the nonce the content security policy in server/app.mts allows inline scripts
// by. `<ServerRouter nonce>` hands it on to <Scripts>, <Links> and <ScrollRestoration>, and
// react's own option puts it on the scripts react streams in. the rest is the default.

import { PassThrough } from 'node:stream';

import { isbot } from 'isbot';
import { renderToPipeableStream } from 'react-dom/server';

import { createReadableStreamFromReadable } from '@react-router/node';
import { ServerRouter } from 'react-router';

import { cspNonce } from '../server/loadContext.mts';
import log, { errorFields } from '../server/utils/log.mts';

import type { RenderToPipeableStreamOptions } from 'react-dom/server';
import type { EntryContext, RouterContextProvider } from 'react-router';

export const streamTimeout = 5_000;

const handleRequest = (
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  loadContext: RouterContextProvider,
) => {
  // https://httpwg.org/specs/rfc9110.html#HEAD
  if (request.method.toUpperCase() === 'HEAD') {
    return new Response(null, { status: responseStatusCode, headers: responseHeaders });
  }

  const nonce = loadContext.get(cspNonce) || undefined;

  return new Promise((resolve, reject) => {
    let shellRendered = false;
    let status = responseStatusCode;
    const userAgent = request.headers.get('user-agent');

    // a crawler waits for the whole page rather than the shell, so it reads what a visitor sees
    const readyOption: keyof RenderToPipeableStreamOptions = (userAgent && isbot(userAgent))
      || routerContext.isSpaMode ? 'onAllReady' : 'onShellReady';

    // abort after the stream timeout, with a second to spare to flush the rejected boundaries
    let timeoutId: ReturnType<typeof setTimeout> | undefined = setTimeout(
      () => abort(),
      streamTimeout + 1000,
    );

    const { pipe, abort } = renderToPipeableStream(
      <ServerRouter context={routerContext} url={request.url} nonce={nonce} />,
      {
        nonce,

        [readyOption]() {
          shellRendered = true;

          const body = new PassThrough({
            final(callback) {
              // cleared here so the closure is not kept alive until the timer fires
              clearTimeout(timeoutId);
              timeoutId = undefined;
              callback();
            },
          });

          responseHeaders.set('Content-Type', 'text/html');

          pipe(body);

          resolve(new Response(createReadableStreamFromReadable(body), {
            headers: responseHeaders,
            status,
          }));
        },

        onShellError(error: unknown) {
          reject(error);
        },

        // an error inside the shell rejects and is logged by react-router itself, so only the
        // ones streamed after it are logged here
        onError(error: unknown) {
          status = 500;

          if (shellRendered) {
            log.error('streamed render failed', errorFields(error));
          }
        },
      },
    );
  });
};

export default handleRequest;
