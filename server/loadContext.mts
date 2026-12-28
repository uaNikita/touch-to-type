// the values the express layer hands to react-router. `getLoadContext` in app.mts fills both.

import { createContext } from 'react-router';

import type { PreloadedState } from 'store/types';

// a thunk, because getLoadContext runs for every request, the data requests of a client-side
// navigation included, while only the root loader wants this, and building it costs a session
// lookup, the account's rows and a generated lesson
export const preloadedState = createContext<() => Promise<PreloadedState>>();

// the nonce the content security policy in app.mts allows inline scripts by, which
// app/entry.server.tsx hands to the render. empty in development, which sends no such policy
export const cspNonce = createContext('');
