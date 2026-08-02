// defined per environment in vite.config.mjs — true in the browser, false under SSR.
// builds inline it; the dev client receives it as a global from /@vite/env, so it is
// never a literal in dev source. its only use is the url rewrite in redux/reducers/fetch
declare const BROWSER: boolean;

interface Window {
  // the server serializes the store into the shell and client/store.js deletes it
  // right after reading, so it is only ever there for the first tick
  PRELOADED_STATE?: Record<string, unknown>;
}
