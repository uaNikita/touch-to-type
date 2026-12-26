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

// react's code for server markup it could not match; a development build words it instead
const MISMATCH = /Minified React error #418\b|^Hydration failed/;

const sent = new Set<string>();

// elements no part of this app renders, which is what an extension puts into a form: a custom
// element — keeper's `keeper-lock`, 1password's `com-1password-button`, `grammarly-extension` —
// or lastpass's container, which is a plain div. one of those where react expected its own markup
// is what a hydration failure usually is. they are noted as they arrive rather than looked for
// later, since react's redraw takes them out again and the extension puts them back when it likes
const foreign = new Set<string>();

const note = (root: Element) => {
  for (const element of [root, ...root.querySelectorAll('*')]) {
    if (element.localName.includes('-') || element.hasAttribute('data-lastpass-icon-root')) {
      foreign.add(element.localName);
    }
  }
};

note(document.body);

new MutationObserver(records => {
  for (const { addedNodes } of records) {
    for (const node of addedNodes) {
      if (node instanceof Element) {
        note(node);
      }
    }
  }
}).observe(document.body, { childList: true, subtree: true });

const send = (kind: Kind, error: unknown, extensions: string[] = []) => {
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
      foreign: extensions,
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

      // an error react recovered from by drawing again in the browser: markup it could not
      // match, or a component that threw — which arrives wrapped in one of react's own (#422,
      // #423, #520) whose stack is react's, so the thrown one is sent instead
      onRecoverableError: error => {
        // eslint-disable-next-line no-console -- what react does with it by default, kept
        console.error(error);

        if (error instanceof Error && MISMATCH.test(error.message)) {
          send('hydration', error, [...foreign]);
        }
        else {
          send('render', error instanceof Error && error.cause instanceof Error ? error.cause : error);
        }
      },
    },
  );
});
