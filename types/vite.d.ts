// what types import.meta.env — SSR in particular, which is how the store's two isomorphic
// guards tell a render from the browser. it replaced a `BROWSER` global defined per vite
// environment, which had to be declared here by hand and taught to eslint and vitest as well
/// <reference types="vite/client" />
