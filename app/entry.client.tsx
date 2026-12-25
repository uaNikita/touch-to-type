// react-router's own entry, written out by `react-router reveal entry.client` so that a script
// failing in a visitor's page is news to more than that visitor: what breaks here is sent to
// server/reports.mts, which logs it and mails it like a 500. the hydration is the default.

import { startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';

import { HydratedRouter } from 'react-router/dom';

type Kind = 'error' | 'rejection' | 'render';

// a page that throws in a loop is one report, and a page that throws five ways is enough
const PER_PAGE = 5;

// a dropped connection is the visitor's network rather than a bug, and fetchJSON has told them so
// on screen already. each browser words it its own way
const NETWORK = /^(?:Failed to fetch|NetworkError when attempting to fetch resource\.|Load failed)$/;

const sent = new Set<string>();

const send = (kind: Kind, error: unknown) => {
  const isError = error instanceof Error;

  if (isError && (error.name === 'AbortError' || NETWORK.test(error.message))) {
    return;
  }

  const message = isError ? `${error.name}: ${error.message}` : String(error);

  if (sent.has(message) || sent.size >= PER_PAGE) {
    return;
  }

  sent.add(message);

  fetch('/api/client-error', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind,
      message,
      stack: isError ? error.stack : undefined,
      page: window.location.pathname,
    }),

    // so a report sent as the page goes away still leaves
    keepalive: true,
  }).catch(() => {});
};

// react hands an uncaught error and a hydration mismatch to this event as well. a script from
// another origin — an extension's, the analytics beacon — is not ours to fix, and arrives either
// with a filename elsewhere or as a bare "Script error." with no error object at all
window.addEventListener('error', ({ error, filename }) => {
  if (error && (!filename || filename.startsWith(window.location.origin))) {
    send('error', error);
  }
});

window.addEventListener('unhandledrejection', ({ reason }) => send('rejection', reason));

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter />
    </StrictMode>,
    {
      // an error a boundary stopped, which react otherwise only writes to the console
      onCaughtError: error => {
        // eslint-disable-next-line no-console -- what react does with it by default, kept
        console.error(error);
        send('render', error);
      },
    },
  );
});
