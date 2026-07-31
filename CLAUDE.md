# CLAUDE.md

Guidance for working in this repository.

## What this is

`touch-to-type` — a touch-typing tutor. Isomorphic (server-rendered + hydrated) React 17 +
Redux app with an Express/MongoDB backend and a Socket.IO multiplayer "Race" mode.
Supports English and Russian keyboard layouts (incl. a Russian typewriter layout).

~12k lines of JS/JSX. **No tests exist** — no test runner, no spec files. Verification is
manual: run the app, or at minimum `npm run eslint-fix`.

Last active February 2021. Dependencies are from that era (webpack 5.24, mongoose 5.11,
socket.io 2.4, React 17). See [Known issues](#known-issues) before assuming anything is
finished.

## Commands

```bash
npm run dev          # webpack --mode=development (watch); writes dist/
npm run build        # webpack --mode=production
npm start            # node --watch server/index.js
npm run start-prod   # node server/index.js
npm run all          # concurrently: start + dev
npm run eslint-fix   # eslint --fix over utils redux blocks client server
npm run parser       # regenerate syllable/noun corpora from Wikipedia (~10 min)
```

**Build before you start the server.** `server/index.js` requires `../dist/compiledServer`,
which webpack emits. On a fresh clone `dist/` does not exist and `npm start` throws
immediately. Correct first run:

```bash
yarn install         # or npm install
npm run dev          # wait for the first emit, leave it watching
npm start            # in a second terminal
```

`npm run all` starts both at once, so the server throws until the first webpack emit lands,
then `node --watch` picks the bundle up. That's expected, not a bug.

`node --watch` follows the required module graph, so it restarts on `server/**` and on
`dist/compiledServer.js` (which `require` caches) but ignores the rest of `dist/`.

MongoDB must be running on `localhost:27017` (db `ttt`) — see `server/config/default.js`.
The app serves on **port 5550**.

Package manager: **Yarn**, but the config is contradictory — `.yarnrc` pins yarn 1.22.10 while
`.yarnrc.yml` pins yarn 2.4.0 (`nodeLinker: node-modules`). `.yarn/cache` is committed but
`yarn.lock` is gitignored, so installs are not reproducible. Don't "fix" this without asking.

## Build pipeline

`webpack.config.js` → `webpack/index.js` merges shared config with two targets and returns an
array, so **one webpack run produces both bundles**:

| Config | Entry | Output | Notes |
|---|---|---|---|
| `webpack/client.js` | `client/entry.jsx` | `dist/main.js`, `vendors.js`, CSS | `DefinePlugin BROWSER: true`, eslint-loader pre-pass, copies `static/` assets |
| `webpack/server.js` | `server/entry.jsx` | `dist/compiledServer.js` (UMD) | `BROWSER: false`, `target: node`, `nodeExternals()`, styles → `null-loader` |

`webpack/watch.js` is merged in only for `--mode=development`.

`dist/compiledServer.js` is the bridge between the two halves: plain-CommonJS server code
imports the aliased/JSX-compiled app through it. Both `server/index.js`, `server/models/user.js`
and `server/controllers/modes/race/socket.js` require it. **Editing shared code under
`constants/` or `redux/` therefore requires a rebuild before the server sees the change.**

### Path aliases

Defined only in `webpack/common.js` — there is no jsconfig/tsconfig, so editors and other
tooling will not resolve them:

`ReduxUtils` → `redux/` · `Blocks` → `blocks/` · `Static` → `static/` ·
`Constants` → `constants/` · `Utils` → `utils/` · `Client` → `client/` · `Server` → `server/`

Use aliases for cross-directory imports; relative paths for siblings. Server-side CommonJS
files (`server/**`, `webpack/**`) can't use aliases — they run un-bundled.

## SSR + state hydration flow

This is the least obvious part of the codebase. `server/index.js` `app.get('*')` does, in order:

1. Reads cookies: `tt_access`, `tt_refresh`, `tt_anonymous`, `tt_temp`, `tt_ls`.
2. Builds initial state by merging `defaults` ← `tt_temp` (LZString-compressed JSON of
   anonymous user state) ← `defaultsWhichCanBeOverwrittenByLS` (only when `tt_ls` is absent).
   Arrays replace rather than merge.
3. Creates a Redux store with `Immutable.fromJS(mergedState)` + thunk.
4. If `tt_refresh` exists → `dispatch(getData())` fetches `/user` server-side and hydrates;
   on failure clears the auth cookies. Otherwise mints an anonymous token.
5. `dispatch(init())` — loads keys for the active keyboard and generates syllable lessons.
6. `renderToString`, then serializes state into `window.PRELOADED_STATE`.
7. `client/store.js` reads `PRELOADED_STATE`, deletes it, and runs `convertListsToSets` —
   **required**, because `Immutable.Set` fields don't survive JSON round-tripping. The set
   paths are hardcoded in `utils/index.js`; add to that list when introducing a new Set in state.

Anonymous users persist state in a cookie (`utils/tempCookie.js`) and localStorage
(`utils/tempLocalStorage.js`); authenticated users persist to Mongo. `processAction(saveToClient,
saveToServer)` in `redux/reducers/main.js` is the fork — use it for anything persisted.

During SSR, `redux/reducers/fetch.js` rewrites relative URLs to `http://localhost:5550` when
`!BROWSER`. That host and port are hardcoded.

## Directory map

```
blocks/         React components. One directory per component.
client/         Browser entry + store creation (hydrate).
server/         Express app, controllers, mongoose models, passport, SSR entry.
redux/          Reducers (ducks-style: reducer + actions + thunks per file).
constants/      defaultState.js and per-language keyboard/corpus data.
utils/          Shared helpers (isomorphic) + the Wikipedia parser (node-only).
static/         Stylus, images, fonts, vendored fontawesome, robots.txt, favicon.
webpack/        Split webpack config.
```

## Conventions

**Component/container pairs.** Each `blocks/X/` holds `component.jsx` (presentational) and,
when connected, `container.js` (only `connect(mapStateToProps, mapDispatchToProps)`).
Import the container where the component is connected, the component where it isn't —
e.g. `Blocks/Race/container` vs `Blocks/Home/component`. Both `mapStateToProps` and
`mapDispatchToProps` are always written as explicit objects; dispatch props use the
`fn: (...args) => dispatch(fn(...args))` form.

**Styling.** Stylus. Two flavors, distinguished by filename and handled by separate webpack rules:
- `*.module.styl` → CSS modules, used through the `react-css-modules` HOC:
  `export default CSSModules(Block, styles)` and `styleName="foo"` in JSX. Note `styleName`,
  not `className` — the HOC resolves it. Pass `{ allowMultiple: true }` for multi-class.
- plain `*.styl` (and `static/stylus/**`) → global. Use `className` for these, `classnames`
  when conditional. Both appear on one element in places (see `Modes/Syllable/Index`).

**Immutable state.** The whole store is Immutable (`redux-immutable`'s `combineReducers`,
`redux-form/immutable`). Always `state.getIn(['user', 'keyboard'])`, never `state.user.keyboard`.
Call `.toJS()` at the container boundary when a component needs plain data. Reducers use
`set`/`merge`/`update`/`setIn`/`updateIn`.

**Reducer modules** (`redux/reducers/*.js`) follow one shape: `const X = 'slice/X'` action-type
consts at the top, `initialState` from `Constants/defaultState`, default-export reducer with a
`switch`, then named action creators, then thunks. Every slice exports `setState` and
`clearState`. Store shape: `form`, `main`, `user`, `fetch`, `text`, `syllable`, `race`.

**ESLint** — airbnb, `babel-eslint`, with notable overrides in `.eslintrc`:
- `brace-style: stroustrup` — `}` and `else` on separate lines. This is pervasive; match it.
- `arrow-parens: as-needed` — `x => x`, not `(x) => x`.
- off: `react/prop-types`, `consistent-return`, `no-param-reassign`, `import/no-cycle`,
  `react/jsx-props-no-spreading`, `linebreak-style`.
- `_id` / `__v` are the only allowed dangling underscores.
- `BROWSER` is a declared global (webpack `DefinePlugin`).

eslint-loader runs as a webpack pre-pass on the client build, so lint errors surface during
`npm run dev`.

**Destructuring style.** Components pull from nested props in one statement:
```js
const { props: { typeChar, lesson } } = this;
```

## Domain vocabulary

Precise and load-bearing — `readme.md` exists mainly to record this:

- **character** — a printable symbol: `'Q'`, `'f'`.
- **key** — a physical keyboard key: `'Shift'`, `'Space'`, `'a'`. Not all keys are characters.
- **id** — a unique key identifier: `'Left Shift'` and `'Right Shift'` are distinct ids sharing
  the key `'Shift'`.

Keyboard definitions in `constants/languages/*/keyboards/*.js` are arrays of
`{ key, shiftKey, type, finger, hand, row, id }`, where `type` ∈ `letter | number |
non-alphanumeric | …`, `finger` ∈ `index | middle | ring | pinky`, `hand` ∈ `left | right`,
`row` ∈ `top | middle | bottom`. `getIdsFromCharacter` maps a character back to the ids that
must be pressed, adding the opposite-hand Shift when the character requires it.

## Typing loop

`blocks/Modes/ContentArea.jsx` is a base class (extended by each mode's `Index/component.jsx`)
holding `keyDownHandler` (Space only, `preventDefault`) and `keyPressHandler` (everything else).
Both ignore events originating inside `.drop-down`, and both call a `_.once`-wrapped
`setStartTypingTime`. Handlers are attached to `document` in `componentDidMount` and removed
in `componentWillUnmount`, which also zeroes the session statistic.

`typeChar` (in `redux/reducers/main.js`) resolves the character to key ids, dispatches
`pressKeys` (plus `pressWrongKeys` on a miss), and unpresses after 100 ms. Per-character
hit/typo tallies accumulate in `main.sessionStatistic.presses` via `ADD_TOUCH`.

## Modes

Routed by `blocks/Modes/component.jsx`; the active mode also lives in `user.mode`.

- **`/syllable`** — generated lessons. Two sub-modes: *fingers* (progressive finger sets, sized
  by `setSize`) and *free* (a chosen letter set). `utils/generateLesson.js` builds ~50-char
  lessons from the frequency-weighted syllable corpus, preferring unused real syllables of
  length 2–4 and falling back to random letters.
- **`/text`** — user-supplied texts, CRUD, per-text typed position.
- **`/game`** — "flying words" game (`blocks/Modes/Game/`).
- **`/race`** — multiplayer, Socket.IO. Incomplete; see below.

Shared UI: `Modes/Keypad` (on-screen keyboard highlighting pressed/wrong/next keys),
`Modes/Actions` (metronome + live statistic).

Other routes: `/` (Home), `/authorization`, `/verify`, `/options`, `/statistic`, `/help`,
`/settings` (behind `PrivateRoute`), `/404`.

## Server

`server/index.js` wires body-parser → cookie-parser → favicon → static `dist/` → passport →
`server/controllers` → SSR catch-all → `server/errors.js`.

REST routers (`server/controllers/index.js`):

| Mount | Routes |
|---|---|
| `/auth` | `signup`, `login` (passport-local), `logout`, `tokens`, `verify-email`, `verify-token`, `restore-access` |
| `/user` | profile, password, delete account, statistic |
| `/text` | text mode CRUD |
| `/syllable` | syllable mode settings |

Auth is JWT via passport-jwt: 15-minute access token, 30-day refresh token, both mirrored into
cookies (`tt_access` / `tt_refresh`). `fetchJSON` in `redux/reducers/fetch.js` transparently
retries once through `/auth/tokens` on a 401, and clears all app data if the refresh also 401s —
prefer it over raw `fetch`.

Errors: throw `APIError` (`server/utils/APIError.js`); `server/errors.js` normalizes those and
mongoose `ValidationError` into JSON. `readme.md` documents the intended status-code semantics.

Models: `user` (nested `modes.text` / `modes.syllable` settings, bcrypt pre-save hook, `toObject`
strips `password`/`_id`/`__v`), `statistic` (`strict: false`), `verification`, `client`.

Mail: nodemailer over Gmail OAuth2, templates in `server/email-templates/`.

Config: the `config` package with `NODE_CONFIG_DIR` forced to `server/config`. `default.js`
holds dev values; `production.js` reads `env.dbhost`, `env.dbuser`, `env.dbpassword`,
`env.secretkey`, `env.PORT`. Deploy target is Heroku (`Procfile`, `heroku-postbuild`).

## Race mode (work in progress)

Socket.IO on namespace `/races`, authenticated from the `tt_access` / `tt_anonymous` cookies in
the handshake headers (`server/controllers/modes/race/socket.js`). Races live **in a
module-level in-memory array** — they don't survive a restart and won't work across dynos.

Client→server events: `get active race`, `get race`, `quick start` (all callback-style).
Server→client: `registered`, `move` (status + optional counter/users), `error`.

`Race` (`Race.js`) is a status machine: `created` → `waiting at least one more racer` →
`waiting for racers` (2 s countdown) → `final countdown` (3 s) → `start` → `ongoing`
(polls progress every 500 ms) → `endend`. A `Racer` gets a random unused transport icon from
`server/utils/transports.js`. Idle races self-destruct after 1 hour.

Unfinished here: `'endend'` is the literal status string used throughout (a typo, but load-bearing
— don't rename it in isolation); `Race.end()` has `// todo: save race to database`;
`waitMinimumRacers()` has an empty `if` branch; several debug `console.log`s remain, including
`console.log(11)` in the token-expiry path; the Laps tab is placeholder markup.

## Language corpora

`constants/languages/<lang>/` holds `syllables.json` (frequency maps for lengths 2/3/4),
`nouns.json`, and `racesTexts.json`, aggregated in `constants/languages/index.js` into
`languages` (corpora) and `keyboards` (layouts tagged with their language).

`utils/parser.js` (`npm run parser`) regenerates `syllables.json` and `nouns.json` by scraping
`Special:Random` from en/ru Wikipedia for 10 minutes, keeping syllables seen >2 times and nouns
>3 times. It **overwrites** those files. `server/getSyllables.js` is an older, syllable-only
copy of the same script that writes to a stale path (`constants/syllables.json`) — prefer
`utils/parser.js`.

## Known issues

- **Committed secrets.** `server/config/default.js` contains a real-looking Gmail address,
  OAuth client id/secret and refresh token in plain text, plus `secretKey: 'white cat'`.
  They're in git history. Rotate them; don't copy the pattern.
- `.env` exists but is empty and nothing reads it (`dotenv` isn't a dependency).
- `yarn.lock` is gitignored while `.yarn/cache` is committed — installs aren't reproducible.
- `task.js` at the repo root is an unrelated algorithm scratch file (XOR-indexed sequence
  queries). Not part of the app; safe to ignore.
- `blocks/PureString.jsx`, `blocks/NavLink.jsx`, `blocks/Key/component.jsx` are bare
  `component.jsx`-less files — the pair convention isn't universal for leaf helpers.
- A commented-out mode dispatch sits in `typeChar` (`redux/reducers/main.js`); mode-specific
  typing is handled in each mode's own reducer instead.
