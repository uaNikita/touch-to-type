// react-router's own entry, written out by `react-router reveal entry.client` so that a script
// failing in a visitor's page is news to more than that visitor: what breaks here is sent to
// server/reports.mts, which logs it and mails it like a 500. the hydration is the default.

import { startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';

import { HydratedRouter } from 'react-router/dom';

type Kind = 'error' | 'rejection' | 'render' | 'hydration';

// a page that throws in a loop is one report, and a page that throws five ways is enough
const PER_PAGE = 5;

// a dropped connection is the visitor's network rather than a bug, and fetchJSON has told them so
// on screen already. each browser words it its own way
const NETWORK = /^(?:Failed to fetch|NetworkError when attempting to fetch resource\.|Load failed)$/;

// how long a password manager takes to put its elements back after react redrew the form
const SETTLE_MS = 2000;

const sent = new Set<string>();

// elements in the page that nothing of ours renders: a custom element — keeper's `keeper-lock`,
// 1password's `com-1password-button`, `grammarly-extension` — or lastpass's container, which is
// a plain div. one of those inside a form is what a hydration failure usually is
const foreignElements = () => {
  const names = new Set<string>();

  for (const element of document.body.querySelectorAll('*')) {
    if (element.localName.includes('-') || element.hasAttribute('data-lastpass-icon-root')) {
      names.add(element.localName);
    }
  }

  return [...names];
};

// what is in the page before react takes it over, which is the markup a mismatch is about
const foreignAtStart = foreignElements();

const send = (kind: Kind, error: unknown, foreign: string[] = []) => {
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
      foreign,
    }),

    // so a report sent as the page goes away still leaves
    keepalive: true,
  }).catch(() => {});
};

// react hands an uncaught error to this event as well. a script from another origin — an
// extension's, the analytics beacon — is not ours to fix, and arrives either with a filename
// elsewhere or as a bare "Script error." with no error object at all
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

      // a page react could not take over from the server's markup, and redrew. an extension's
      // elements are gone from the redrawn form until it puts them back, so the page is looked at
      // twice: as the server sent it, and once the extension has had time to
      onRecoverableError: error => {
        // eslint-disable-next-line no-console -- what react does with it by default, kept
        console.error(error);

        setTimeout(() => {
          send('hydration', error, [...new Set([...foreignAtStart, ...foreignElements()])]);
        }, SETTLE_MS);
      },
    },
  );
});
