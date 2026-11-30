// the one value the express layer hands to the route loaders. `getLoadContext` in app.mts
// fills it; root.tsx is the only route that reads it.
//
// it is a thunk rather than the state itself because getLoadContext runs for every request,
// including the data requests a client-side navigation makes, while only the root loader
// wants this — and building it means a session lookup, the settings and progress of the account
// behind it, and a generated lesson. too much to pay for a navigation that never asks.

import { createContext } from 'react-router';

import type { PreloadedState } from 'store/types';

const preloadedState = createContext<() => Promise<PreloadedState>>();

export default preloadedState;
