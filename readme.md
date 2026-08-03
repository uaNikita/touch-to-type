# touch-to-type

A touch-typing tutor with English and Russian layouts (including the Russian typewriter
layout). Four modes: generated syllable lessons, your own texts, a "flying words" game, and
a Socket.IO multiplayer race (work in progress).

Isomorphic React 19 + zustand on Express + MongoDB, built with Vite 8, styled with SCSS. The
server renders the page and serializes the store into it; the browser hydrates and takes
over.

The store has a vitest suite (`npm test`); nothing else does, so verification of the rest is
manual. At minimum, run `npm run lint`.

## Getting started

You need **Node 24.8+** and **MongoDB on `localhost:27017`** (database `ttt`,
created on first write — verified against MongoDB 8.3):

```bash
docker run -d --name ttt-mongo -p 27017:27017 mongo:8   # if you don't have one
```

Yarn 4.18 ships with the repo, so enable corepack once instead of installing it:

```bash
corepack enable
yarn install
npm start
```

Open **http://localhost:5550**. The first request is slow — the server connects to the
database and generates lessons.

There is no build step in development. Vite runs inside Express in middleware mode, so edits
under `blocks/`, `store/`, `client/`, `constants/` and `utils/` appear on the next page load
with no restart and no rebuild. `server/**` is TypeScript that node type-strips and runs
itself, so `node --watch` restarts it — scoped to that directory on purpose, since watching
everything the process loads picks up Vite's own cache writes and turns into an endless
restart loop.

## Commands

| | |
|---|---|
| `npm start` | development |
| `npm run lint` | eslint; `npm start` does **not** run it, but `npm run build` stops on its errors |
| `npm run eslint-fix` | the same, with `--fix` |
| `npm run typecheck` | `tsc --noEmit` over the whole tree — `strict` and `checkJs` are both on |
| `npm test` | vitest over `store/index.test.ts` — the store's actions, and nothing else yet |
| `npm run test-watch` | the same, watching |
| `npm run build` | lint → typecheck → test → clean `dist/` → client and server bundles |
| `npm run start-prod` | serve the built bundle on the same port |
| `npm run parser` | rescrape the syllable and noun corpora — takes 10 minutes and **overwrites** them |

## Layout

```
blocks/      React components — index.jsx per directory, reaching the store itself
client/      browser entry point and store hydration
server/      Express, controllers, mongoose models, passport, the SSR entry point (.mts)
store/       the zustand store: the factory, the react binding, one file per slice
constants/   initial state, keyboard layouts, language corpora
utils/       isomorphic helpers + the Wikipedia parser
static/      SCSS sources and vendored fontawesome — bundled
public/      copied to dist/ verbatim — images, media, favicon, robots.txt
types/       ambient declarations: stylesheets, BROWSER, window.PRELOADED_STATE
```

Architecture and code conventions: [CLAUDE.md](CLAUDE.md).

## Configuration

`server/config/` is read by the `config` package: `default.cjs` for development,
`production.cjs` for Heroku environment variables. They are the only CommonJS files left —
`config` resolves them by name and `require`s them. Everything reads them through
`server/config.mts`, which is where the expected shape is written down.

> ⚠️ **`default.cjs` has real credentials committed** — a mail account, Google OAuth
> id/secret and refresh token, and the JWT secret. They are in the git history, so treat
> them as compromised and reissue them.

Two switches that look alike: `SERVE_BUILD=1` serves assets from `dist/` (that's
`start-prod`), while `NODE_ENV=production` switches the config file. Locally you only want
the first — `production.cjs` expects Heroku variables and crashes without them.

## Gotchas

| Symptom | Cause |
|---|---|
| `EADDRINUSE :::5550` | an old process is still listening |
| database connection error | MongoDB isn't running |
| `npm run build` fails on working code | it starts with the linter — look further up the log |
| `Configuration property "secretKey" is not defined` | `NODE_ENV=production` is set locally |
| page renders but typing does nothing | likely a hydration mismatch — check the browser console |

## Vocabulary

Baked into field and function names throughout:

- **character** — a printable symbol: `'Q'`, `'f'`
- **key** — a physical key: `'Shift'`, `'Space'`, `'a'`. Not every key is a character
- **id** — a unique key identifier: `'Left Shift'` and `'Right Shift'` share the key `'Shift'`

That is why keyboard definitions use `key` and `shiftKey` rather than character.

## API status codes

| Status | Name | When |
|---:|---|---|
| 200 | OK | Everything is working |
| 201 | OK | New resource has been created |
| 204 | OK | The resource was successfully deleted |
| 304 | Not Modified | The client can use cached data |
| 400 | Bad Request | The request was invalid or cannot be served; the payload explains why |
| 401 | Unauthorized | The request requires user authentication |
| 403 | Forbidden | Understood, but refused or not allowed |
| 404 | Not Found | There is no resource behind the URI |
| 409 | Conflict | Fulfilling the request would cause a resource conflict — duplicate entries, deleting a root object without cascade |
| 422 | Unprocessable Entity | The entity cannot be processed — bad image format, missing mandatory fields |
| 500 | Internal Server Error | Avoid this one. Log the stacktrace, don't return it |
| 503 | Service Unavailable | Temporarily overloaded or down for maintenance |
