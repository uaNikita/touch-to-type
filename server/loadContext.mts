// the values the express layer hands to react-router. `getLoadContext` in app.mts fills both.

import { createContext } from 'react-router';

import type { PreloadedState } from 'store/types';

// root.tsx is the only route that reads it.
//
// it is a thunk rather than the state itself because getLoadContext runs for every request,
// including the data requests a client-side navigation makes, while only the root loader
// wants this — and building it means a session lookup, the settings and progress of the account
// behind it, and a generated lesson. too much to pay for a navigation that never asks.
export const preloadedState = createContext<() => Promise<PreloadedState>>();

// the nonce the content security policy in app.mts allows inline scripts by, which
// app/entry.server.tsx hands to the render. empty in development, which sends no such policy
export const cspNonce = createContext('');
