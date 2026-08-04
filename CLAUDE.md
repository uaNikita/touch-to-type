# CLAUDE.md

Guidance for working in this repository.

## What this is

`touch-to-type` — a touch-typing tutor. Isomorphic (server-rendered + hydrated) React 19 +
zustand app with an Express/PostgreSQL backend and a Socket.IO multiplayer "Race" mode.
Supports English and Russian keyboard layouts (incl. a Russian typewriter layout).

~12k lines, and **two test files**: `store/index.test.ts` (29 cases over the store's actions,
the layer SSR never reaches and the browser is otherwise the only way to) and
`blocks/StatisticPage/rows.test.ts` (14 over the chart arithmetic, which has to agree with
what postgres answers). Both are pure — no dom, no server. Nothing else is covered: no
component renders, no route, no socket. Verification outside them is still manual — run the
app, or at minimum `npm run lint`.

Written in early 2021 and being modernized incrementally: the build moved from webpack to
Vite, React went 17 → 19, `redux-form` gave way to `react-hook-form` and the airbnb/eslintrc
lint setup to an ESLint 10 flat config, `react-router` went 5 → 7, the store went from
redux + Immutable.js to zustand + plain objects, and MongoDB with mongoose 5 gave way to
PostgreSQL with drizzle while a hand-rolled JWT stack gave way to better-auth sessions. See
[Known issues](#known-issues) before assuming anything is finished.

## Commands

```bash
npm start            # development: node --watch-path=./server, vite as express middleware
npm run build        # lint, typecheck, test, clean, then both production builds
npm run start-prod   # serve the built bundle locally (SERVE_BUILD=1)
npm run lint         # eslint over the whole repo
npm run eslint-fix   # the same, with --fix
npm run typecheck    # tsc --noEmit
npm test             # vitest run
npm run test-watch   # vitest, watching
npm run parser       # regenerate syllable/noun corpora from Wikipedia (~10 min)
```

**No build step in development.** A fresh clone runs on `yarn install` then `npm start` —
`dist/` is not involved. Vite is created in middleware mode inside `server/index.mts`, serves
the client modules, and loads `server/entry.tsx` through `ssrLoadModule` on every request, so
an edit to any component shows up on the next reload with no restart and no rebuild.

`node --watch` still restarts on `server/**`, since those files are the ones Node loads
itself and Vite never sees.

**The `--watch-path=./server` in `npm start` is load-bearing.** Bare `--watch` follows every
file the process loads, which once Vite is in the graph means most of `node_modules` — and
Vite's dep optimizer writes into `node_modules/.vite/`. Each write restarts the server, each
restart makes the optimizer write again, and it never serves a request: measured 69 restarts
and zero responses. `SERVE_BUILD=1`, which never constructs Vite, restarts zero times under
the same bare `--watch`.

**Two switches that look like one.** `SERVE_BUILD=1` makes the server use `dist/` — the built
`compiledServer.js` plus `express.static` plus the manifest — instead of Vite. `NODE_ENV`
separately drives which file the `config` package reads. Heroku sets `NODE_ENV=production`,
which implies `SERVE_BUILD`; locally you want `SERVE_BUILD` alone, because `production.cjs`
expects Heroku's env vars and dies without them. That is what `start-prod` does.

**PostgreSQL must be running on `localhost:5432`, db `ttt`** — see
`server/config/default.cjs`. MongoDB is no longer involved at all.

`default.cjs` deliberately carries no database credentials: `username` and `password` are
absent there, and `pg` falls back to `PGUSER` / `PGPASSWORD` from the environment when they
are. Set those rather than writing them into the config, which is committed. **better-auth
reads `BETTER_AUTH_SECRET` from the environment for the same reason.** Without `PGPASSWORD`
against a SCRAM server every query dies with *"client password must be a string"*, and
`drizzle-kit migrate` hangs on its spinner rather than reporting the failure.

Migrations live in `server/migrations/` and are `drizzle-kit`'s: `npm run db-generate` writes
one from the schema, `npm run db-migrate` applies it. Both need `--config=drizzle.config.mts`,
which the scripts pass, because drizzle-kit only looks for `drizzle.config.{ts,js,json}` on its
own. It also cannot generate without a TTY when a diff both drops and creates a table — it asks
whether that is a rename — so a change of that shape has to be split into two generate steps.

The app serves on **port 5550**, and in development the HMR websocket shares it.

Package manager: **Yarn 4.18** (`.yarnrc.yml`, `nodeLinker: node-modules`), with `yarn.lock`
committed and no zero-installs.

`engines` asks for **Node ≥ 24.8**, and every part of that is load-bearing: nothing polyfills
`fetch` any more; eslint 10 refuses to run below `^20.19 || ^22.13 || >=24`; and **type
stripping runs `.ts` directly, unflagged and without a warning**, which is what lets
`server/**` be typescript at all — it is the one part of the tree no bundler touches. Heroku
has no version pinned anywhere else, so this field is what keeps the dyno off an older one.

Node runs the whole server without a build step of any kind: `npm start` and the `Procfile`
both say `node server/index.mts`, and there is no transpile in front of it.

**`package.json` says `"type": "module"` and the whole tree is ESM.** `server/**` was
CommonJS until it wasn't; the only `require` left in it is the one in `server/config.mts`,
and the only CommonJS files anywhere are the two the `config` package loads by name. See the
extension table under [Conventions](#conventions) for what each extension is doing.

## Build pipeline

`vite.config.mjs` describes both bundles; which one you get depends on the `--ssr` flag, so
**a full build is two vite runs** (`build-client` then `build-server`):

| Run | Entry | Output | Notes |
|---|---|---|---|
| `vite build` | `client/entry.tsx` | `dist/assets/{entry,vendor,rolldown-runtime}-<hash>.{js,css}` + manifest | `BROWSER: true`, copies `public/`, svgo pass over the copied images |
| `vite build --ssr server/entry.tsx` | `server/entry.tsx` | `dist/compiledServer.js` (ESM) | `BROWSER: false`, deps stay external, CSS modules export class names but emit no file |

Both write into the same `dist/`, so neither may empty it — `npm run build` cleans up front
instead, and stale hashed files in a dev `dist/` are harmless because the manifest names the
current ones.

There is no `index.html`. The client build emits `dist/.vite/manifest.json`, and
`readAssetTags` in `server/index.mts` walks it from the `client/entry.tsx` key to build the
`<link rel="stylesheet">`, `<link rel="modulepreload">` and `<script type="module">` tags for
the SSR shell. Imports are walked before a chunk's own CSS so vendor stylesheets stay ahead
of app ones in the cascade. In development none of that runs: the shell points straight at
`/client/entry.tsx` and `vite.transformIndexHtml` adds the HMR client and the react-refresh
preamble, which is why the shell spells out `<head>` and `<body>` — that is where they land.

`dist/compiledServer.js` is only loaded when `SERVE_BUILD` is set, and `server/index.mts` is
the one file that needs it. It reaches it through `await import(bundlePath)` with the path in
a *variable*: a literal specifier would pull the file into the `tsc` program, and typecheck
would then fail on a clean clone that has never built. `server/models/user.mts` and
`server/controllers/modes/race/socket.mts` read `constants/` from source instead — node loads
those two modules itself, which is fine now that `package.json` declares the package ESM.

`BROWSER` is defined per Vite environment (`client` true, `ssr` false). Builds inline it;
the dev client instead receives it as a global from `/@vite/env`, so it is never a literal in
dev source. Its only use is the SSR URL rewrite in `store/slices/fetch.ts`.

The client environment used to define `global` as `globalThis` as well, and that went out
with `chartist`: its UMD wrapper ended in `this || global`, an unguarded read, and `this` is
`undefined` at the top level of an ES module, so the whole page died on load without the
shim. Nothing left in the bundle reads `global` that way — every remaining occurrence is a
`typeof global === 'object' && global` guard in lodash and friends, and `typeof` on an
undeclared name yields `"undefined"` instead of throwing, which is the entire point of the
pattern. Don't put the define back without checking the bundle for an unguarded read first.

`react-day-picker` is the one entry in the ssr environment's `resolve.noExternal`. It ships
ESM and CommonJS side by side, and an externalized dep is reached through the CommonJS half,
whose named exports Vite cannot see — `import { DayPicker }` then fails at request time with
a 500. Bundling it into the SSR graph picks the ESM half instead, at the cost of ~135 kB in
`dist/compiledServer.js`. Its own dependencies (`date-fns`, `@date-fns/tz`) stay external.

### Path aliases

**`tsconfig.json` is the only place they are declared.** `paths` there names five, all
lowercase and identical to the directory they point at — `blocks/` · `constants/` ·
`static/` · `store/` · `utils/` — and three consumers read that one table:

| consumer | how |
|---|---|
| both vite builds and the dev server | `resolve.tsconfigPaths: true` |
| `tsc` and the editor | natively |
| eslint | `createTypeScriptImportResolver` in `settings['import-x/resolver-next']` |

Adding an alias is therefore one line, and nothing can drift out of step with anything else.
`import-x/no-unresolved` is on because of that resolver: an import of a file that moved is a
lint error now, not a build one — and the check is case-sensitive, so `Blocks/Loader` fails
on Windows too.

The bare form is listed only for `store` and `utils`, the two directories with an index;
`from 'blocks'` resolves to nothing and is meant to. Nor is there a bare `constants`, which
would shadow the deprecated node builtin of that name.

`resolve.tsconfigPaths` is vite 8's own option — `vite-tsconfig-paths` does the same job and
vite logs a notice asking you to drop it. It is **not** a `resolve.alias`, which would
rewrite the prefix unconditionally, in a dependency's imports as much as in ours: the
mapping applies only to importers the tsconfig's `include` covers. A scratch entry written
into `dist/` therefore has to import relatively — `dist` is excluded.

Use aliases for cross-directory imports; relative paths for siblings. `server/**` can't use
aliases — it runs un-bundled, and nothing rewrites the prefix for Node.

## SSR + state hydration flow

This is the least obvious part of the codebase. `render` in `server/index.mts`, called from the
`app.get('/{*splat}')` catch-all, does the following in order:

0. `loadEntry()` — the built bundle under `SERVE_BUILD`, otherwise `vite.ssrLoadModule`. This
   is awaited *per request* in development, which is what makes edits appear without a restart.
1. Reads cookies: `tt_anonymous`, `tt_temp`, `tt_ls`, and asks `getSessionUser` (from
   `controllers/api/authenticate.mts`) for the better-auth session behind the request's own
   headers. There is no auth cookie of ours to read any more — the session cookie is
   better-auth's, and httpOnly.
2. Builds initial state with `mergeState` (`utils/index.ts`), merging `defaults` ← `tt_temp`
   (LZString-compressed JSON of anonymous user state) ← `defaultsWhichCanBeOverwrittenByLS`
   (only when `tt_ls` is absent). Arrays replace rather than merge. The leading `{}` in
   `objectsToMerge` is what keeps the store from *being* `defaults` when nothing overrides it.
3. `createAppStore(mergedState)` — a store of its own, per request. Never a module-level
   one: two visitors rendering at the same moment must not see each other.
4. With a session → `setData(await hydrationPayload(authUser))`, the same payload
   `GET /api/user` answers with, built from the database rather than fetched. Otherwise mints
   an anonymous token. **This used to be `getData()`, which made an HTTP request to
   `http://localhost:5550/user` — the process asking itself who the visitor was.**
5. `init()` — loads keys for the active keyboard and generates syllable lessons.
6. `renderToString`, then `splitHead` peels the hoisted `<title>`/`<meta>`/`<link>` off the
   front of the result into `<head>` (see below), and `serialize(store)` — the six data
   slices, without the actions — goes into `window.PRELOADED_STATE`.
7. `client/entry.tsx` reads `PRELOADED_STATE`, deletes it, and passes it to `createAppStore`
   as written. It used to have to repair it first — `convertListsToSets` rebuilt three
   `Immutable.Set` fields that JSON had flattened to arrays. Keep state JSON-round-trippable
   and that stays unnecessary: no Sets, Maps, dates or class instances in the store.

Steps 3–5 are why `useSelector` passes `store.getState` as the *server* snapshot rather
than using zustand's own `useStore` or `useStoreWithEqualityFn`. Both of those hand
`getInitialState` to `useSyncExternalStore`, and that is frozen at the moment the store was
built — before `setData` and `init` have run. Every selector then reads an empty store: the
texts render a loader, and `/syllable/free` renders `null.indexOf` and answers 500. The
markup was otherwise identical, so only a route-by-route SSR snapshot catches it.

Anonymous users persist state in a cookie (`utils/tempCookie.ts`) and localStorage
(`utils/tempLocalStorage.ts`); authenticated users persist to postgres.
`processAction(saveToClient, saveToServer)` in `store/slices/main.ts` is the fork — use it for
anything persisted.

**`processAction` and `fetchJSON` both do nothing when `!BROWSER`, and that is load-bearing.**
`init()` runs during SSR and generates a lesson, which goes through `processAction` — and for a
signed-in visitor `user.email` is set by then, so a render used to try to *persist* it. That
only ever appeared to work because `fetch.ts` rewrote the relative url to
`http://localhost:5550` and the unauthenticated request 401'd. With the rewrite gone, node's
`fetch` rejected the relative url and the unhandled rejection took the process down. A render
must not write; those two guards are what says so.

## Directory map

```
blocks/         React components. One directory per component, holding index.jsx —
                so a component is imported by its directory. blocks/Form/ is the
                react-hook-form plumbing shared by all of them.
client/         Browser entry + store creation (hydrate).
server/         Express app, controllers/api/ (routers), queries/ (drizzle), schema.mts +
                authSchema.mts, auth.mts, migrations/, SSR entry. config.mts and
                database.mts are the two bootstraps index.mts imports before anything.
store/          The zustand store: index.js (factory), react.jsx (the react binding —
                StoreProvider, useSelector, useActions), slices/ (data + actions per slice).
constants/      defaultState.ts, meta.ts (per-route head metadata), per-language
                keyboard/corpus data.
utils/          Shared helpers (isomorphic) + the Wikipedia parser (node-only).
static/         SCSS sources and the vendored fontawesome package — all bundled.
public/         Copied to dist/ verbatim: images, media, favicon.
```

The `static/` ↔ `public/` split is the rule for every asset: if something is reached through
an `import` or a relative `url()` it belongs in `static/`; if it is fetched by a fixed
root-relative path (`/images/…`, `/media/…`) it belongs in `public/` and must never be
imported, because the bundler does not rewrite those paths.

## Conventions

**A component reaches the store itself.** `useSelector(selector)` for data and
`useActions()` for the actions, both from `store/react`. There is no `container.js`
anywhere and no `connect` to write one with — every component is imported as
`import Keypad from 'blocks/Modes/Keypad'`.

```js
const { keys, pressedKeys } = useSelector(({ main }) => ({
  keys: main.keys,
  pressedKeys: main.pressedKeys,
}));

const { processSetUserSettings } = useActions();
```

`useSelector` subscribes and re-renders only when the selection changes by shallow
comparison, so returning a fresh object each call is fine as long as its values are stable.
`useActions` does not subscribe at all: the bag is built once per store and never changes
identity, which also makes an action safe in a dependency array.

**Two class components are left, and neither has a container.** `Game/Index` and
`Race/Race` are imperative in a way hooks would only disguise — self-scheduling timers and
a mutable word list in one, a socket that carries the whole race state in the other, and
handlers in both that must read that state as it stands at the keystroke. Each file
therefore holds two components: the class, and a small function component around it that
does the store reading and renders it. That is not `connect` under another name — it takes
no `mapStateToProps`, it is written out in full, and it is the file's default export, so
callers still import the directory like everywhere else.

`connect` is gone, all 35 containers with it, and **there is no way to add one back**.

**Routing** is react-router 7, and four things it dropped shape the code:
- **No `withRouter`.** `useLocation` / `useNavigate` / `useParams` only, so a component that
  reads the router is a function component. `history.push(x)` is `navigate(x)` and
  `history.replace(x)` is `navigate(x, { replace: true })`.
- **No pattern params.** v5 could write the constraint into the path; `:textId(\d+)` is now a
  plain `:textId` plus a digits check in `Modes/Text` that redirects to `/404` — without it
  `/text/abc` would answer 200. A param also can no longer share a segment with static text,
  which is why `race-:raceId(.{16})` is gone and `Modes/Race` reads the id off `pathname`
  with a regex instead. A bare `:raceId` route would have outranked the tabs and swallowed
  `/race/quick-start`.
- **No `activeClassName`.** react-router's own `NavLink` takes a `className` function that is
  handed `{ isActive }`. `blocks/NavLink.tsx` is a different component that happens to share
  the name — it renders a `<span>` for the current section rather than an anchor — and it
  keeps `activeClassName` as its own prop. Don't swap one for the other; the markup differs.
- **No `Switch`, `Redirect`, `component=` or `render=`.** `Routes` picks by specificity rather
  than source order, `element={<X />}` replaces both `component` and `render`, and a nested
  `Routes` matches relative to what the parent splat left over — so child paths are written
  without a leading slash.

**Charts** are Recharts, in `blocks/StatisticPage/index.tsx` and nowhere else. Four bar
charts; three of them share one session row each, since they all plot the same x axis. It
replaced chartist, which was last released in 2019 and was driven imperatively — four refs,
`new Chartist.Bar(...)` in `componentDidMount`, `.update()` on every filter change, and no
`componentWillUnmount`, so the instances leaked. Recharts takes the data as a prop, which is
why all of that is gone rather than ported.

**There are two ways in to that data, and they must agree.** For a signed-in visitor the
sums come from `GET /api/statistic`, so a filter change is a request — the response is held
in component state beside the url it answered, which is what keeps a slow answer from being
drawn against a newer axis. For a visitor without an account there is nothing to ask: their
sessions only ever exist in `localStorage`, under `user.statistic`, and the browser sums them
itself. Both paths meet in `blocks/StatisticPage/rows.ts`, which is a plain module precisely
so the agreement can be tested — including the filter semantics, which are the ones
`server/queries/statistic.mts` implements and are odd enough to be worth pinning: `from` is
strictly greater and tests the session's start, `to` tests its end against the end of that
day. `user.statistic` is **not** in the hydration payload; it used to be every session ever
typed with every keystroke of each, sent on every render, and that is what `/api/statistic`
was built to stop.

- **Colours live in the component**, not the stylesheet, because Recharts takes them as
  props. The stylesheet keeps only the height, which `ResponsiveContainer` needs from its
  parent or it measures zero and draws nothing.
- The hits/typos green and red are the pair chartist used, and they separate by **ΔE 7.3
  under protanopia** — allowed only when something besides colour also distinguishes them.
  The legend is that something; chartist rendered none. Don't drop it, and don't add a
  third series to those two charts without re-checking the separation.
- Charts with one series deliberately have **no** legend: the heading names the series.
- SSR renders the container and no marks, since there is nothing to measure server-side.
  That is fine here — the page renders a loader until the rows arrive, and for a signed-in
  visitor they arrive from a request the browser makes — but it does mean a chart is never
  part of the server markup, so don't rely on one being there.

**Styling.** SCSS (`sass-embedded`), in two flavors distinguished by filename:
- `*.module.scss` → CSS modules. `import styles from './x.module.scss'`, then
  `className={styles.foo}`. Class names are `[name]__[local]___[hash:base64:5]`; the client
  and SSR builds hash identically, which is what makes hydration match — don't change
  `css.modules.generateScopedName` for one build only. One dynamic key is left —
  `styles[\`message_${x}\`]` in `Game` — so grep before renaming in that stylesheet.
  `Race` had one too, for the 30 transport icons; it now sets `backgroundImage`
  inline instead, since the url is fixed and served from `public/`.
- plain `*.scss` (and `static/styles/**`) → global. Use `className` for these, `classnames`
  when conditional. Both appear on one element in places (see `Modes/Syllable/Index`).

Stylus was the original preprocessor and none of what it offers over sass was ever used —
no variables, mixins, loops or colour functions, only nesting and `&`-concatenation. The
conversion was therefore mechanical, and the emitted CSS is byte-identical to what stylus
produced once the module hashes (which are content-derived, so they all moved) are
normalized away. Two stylus-only things had to go: **property lookup** (`height: @width`,
which walks up the nesting chain for the value) is inlined as a literal in 19 places, and
`syllable.styl` called an `mb` mixin that was never defined anywhere — stylus dropped that
rule silently, so the class had never reached the stylesheet and it is gone now.

`static/styles/` holds the global sheet. `main.scss` is the only entry point there and is a
plain `@use` manifest; every other file is a `_`-prefixed partial, and the `@use` order *is*
the cascade order. Sass requires `@use` before any rule, which is why the element styles that
used to sit in the middle of that list live in `_base.scss`.

**Dates.** `date-fns` only — `moment` and `dayjs` were both removed. Note its format tokens
differ from the dayjs ones the code used to carry: `yyyy` and `dd`, not `YYYY` and `DD`.

**Forms.** `react-hook-form`, and the forms are the only function components with hooks in a
codebase that is otherwise classes — that split is deliberate, not drift. A form calls
`useAppForm(validate)` (`blocks/Form/useAppForm.ts`), wraps its markup in `FormProvider`, and
uses `blocks/Form/Field` for each input:

- `useAppForm` runs in `mode: 'onChange'`, because every submit button is disabled through
  `!formState.isValid` and that would otherwise stay stale until the first submit attempt.
- Validators in `utils/validation.ts` return a flat `{ field: message }` map and the forms
  compose them with object spread. `useAppForm` adapts that to a resolver; keep the shape.
- `blocks/Form/Field` translates react-hook-form's `field`/`fieldState`/`formState` into the
  `input`/`meta` pair `blocks/RenderField` still expects, so `RenderField` is untouched by the
  migration. It also carries `normalize`, the `(event, newValue)` `onChange` signature, and a
  local `active` flag, none of which react-hook-form has.
- Field errors from the API arrive as `{ field: message }` too; push them in with
  `blocks/Form/setServerErrors` (this replaced `SubmissionError`).
- `RenderField` builds its `id` as `field-${name}`, and two forms on `/settings/account` both
  have a `confirmNewPassword` field — the ids collide there.

**State is plain objects**, held immutably by convention: `state.user.keyboard`, and an
action returns a new object rather than touching the one it was handed. A selector reads
the branch straight — the `.toJS()` that used to sit at every container boundary is gone,
and with it the re-render on every action it caused, since an untouched branch now keeps its
reference and `useSelector`'s shallow compare can see that.

The store was Immutable.js until it wasn't, and three things it did for free now have to be
done on purpose:

- **Deep merges go through `mergeState`** (`utils/index.ts`), which replaced `mergeDeep`.
  An array in the source *replaces* the one it lands on — `statistic`, `letters` and
  `entities` all arrive whole, and both other readings corrupt them: lodash merges arrays
  index-wise, immutable concatenated them. A branch the source doesn't mention keeps its
  reference, which is what makes the shallow compare above work.
- **Nothing may mutate.** `initialState` is `_.cloneDeep(defaults.<slice>)` so live state
  never aliases `constants/defaultState`, and `mergeState` rebuilds every object it copies
  from — which matters because `setData` mutates the `/user` response object in place.
- **State must survive `JSON.stringify` → `JSON.parse`**, because that is the whole of
  hydration now. No Sets, Maps, dates or class instances. `pressedKeys`, `pressedWrongKeys`
  and `syllable.free.options.letters` were `Immutable.Set` and are plain arrays kept unique
  through `_.union` / `_.difference` / `_.without`.

The one thing already in the store that breaks that last rule is `race.socket`, a live
Socket.IO client — it is only ever set in the browser, so it never reaches `renderToString`.

**Slice modules** (`store/slices/*.ts`) each default-export a factory taking
`{ patch, reset, get }` and returning **its data under its own slice key plus its actions,
flat beside it**. `patch` merges into that slice and takes either an object or a function of
the current slice; `reset` replaces it; `get` reaches the whole store.

**`store/types.ts` is where the whole shape is written down** — `MainState`, one `<Slice>Actions`
interface per slice, and `Store` as the intersection of all twelve. A factory is typed
`(api: SliceApi<'user'>) => Slice<'user', UserActions>`, so `get()` sees every action of every
slice while no slice imports another. The composition in `store/index.ts` is the one loose
spot and deliberately so: it walks a map of factories with different slice types, so it casts
once, at that boundary, where nothing but the wiring can be wrong.

Actions being flat is what lets any of them call any other — `get().fetchJSON(...)`,
`get().setUserState(...)` — with no slice importing another and no circular imports. It also
means **an action name has to be unique across all six slices**, since a later slice would
silently overwrite an earlier one's: hence `setUserState` / `setTextState`, and
`updateTextCharToType` / `updateSyllableCharToType`. Only the data keys are serialized;
`serialize(store)` in `store/index.ts` picks them by name.

Every slice has a `clear<Slice>State`, and every slice but `main` a `set<Slice>State` —
`main` is the one slice absent from `defaultState`, nothing merges into it from outside, and
its `SET_STATE` used to sit unexported reading an `action.state` no action creator ever set.
Anything throttled (`_.throttle` around a save) is built **inside** the factory, so it is per
store rather than per module: at module level one signed-in visitor's save would swallow the
next visitor's, since the server creates a store per request.

Store shape: `main`, `user`, `fetch`, `text`, `syllable`, `race` — form state is not in the
store at all since `redux-form` went.

**ESLint** — flat config in `eslint.config.mjs`, ESLint 10. There is no preset: airbnb never
made it past `.eslintrc` and ESLint 8, so the config is assembled from the plugins' own
`recommended` sets — `@eslint/js`, `eslint-plugin-import-x`, `eslint-plugin-react` (plus its
`jsx-runtime` config), `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y` — and nothing
else is switched on unless something in the tree needs it. Keep it that way: add a rule when
the code asks for one, not preemptively.

**`settings.react.version` reads `react/package.json` instead of saying `'detect'`**, and that
is not a style choice. `eslint-plugin-react` implements detection through
`context.getFilename()`, which ESLint 10 removed, so `'detect'` throws
*"contextOrFilename.getFilename is not a function"* before the first file is linted. Reading
the version through `createRequire` gets the same answer without entering that code path, and
without a literal to keep in sync by hand. Two more of the plugin's rules still call removed
`context` methods — `react/jsx-filename-extension` and `react/forward-ref-uses-ref` — and
neither is in `recommended`, so switching either on means fixing the plugin first.
`eslint-plugin-react` and `eslint-plugin-jsx-a11y` both still cap their peer range at ESLint 9,
which yarn reports on every install; jsx-a11y calls nothing that was removed, so for it the
range is only stale metadata.

Formatting is `@stylistic/eslint-plugin` through `configs.customize`, because ESLint removed
every layout rule from core. Two settings are load-bearing:
- `braceStyle: 'stroustrup'` — `}` and `else` on separate lines. Pervasive; match it.
- `arrowParens: false` → `as-needed` — `x => x`, not `(x) => x`.

Neither can be expressed by Prettier or Biome, which is the reason formatting stays inside
ESLint rather than moving to a formatter.

The short override list is all justified by the tree, not by taste — `react/prop-types` off
(no propTypes anywhere), `import-x/no-named-as-default-member` off (it used to be
`Immutable.fromJS`; what keeps it off now is `importPlugin.flatConfigs` in the config file
itself), and `no-console` / `no-underscore-dangle` / `@stylistic/max-len` kept on because
the code already carries `eslint-disable` comments for them.

`jsx-runtime` means **no `import React` for JSX** — React 19 with Vite's automatic runtime
needs it only when the file actually references `React.something`. Importing it unused is now
a `no-unused-vars` error.

`eslint-plugin-react-hooks` is on at v7, whose `recommended` is the whole React Compiler rule
set (`purity`, `refs`, `immutability`, …). Two places disable a rule from it with a comment
explaining why: the live speed readout in `Modes/Actions/Statistic` and the ref-backed email
in `Authorization/SignIn`.

`npm run lint` is `eslint .` and covers the whole repo — `constants/`, `vite.config.mjs` and
`server/config/` included, which the old `--ext .jsx --ext .js utils redux blocks client
server` invocation missed. Ignores (vendored fontawesome, `dist/`, `task.js`) are in the
config; `.eslintignore` is not read by flat config and is gone.

`npm run build` runs `npm run lint` and then `npm run typecheck`, stopping on either, so a
broken build never reaches Heroku. `npm start` does **not** run them — do it yourself while
working.

**The tree is TypeScript, `strict` and `checkJs` both on.** Three extensions are in play and
each one is load-bearing:

| extension | where | why not plain `.ts` |
|---|---|---|
| `.ts` / `.tsx` | `blocks/` `client/` `constants/` `store/` `utils/` `server/entry.tsx` | — |
| `.mts` | every other file in `server/**`, plus `utils/parser.mts` | node runs these itself, stripping the types; everything with a bare `.ts` goes through vite. `"type": "module"` would make `.ts` work too, but then nothing at the filename says which half of the tree a file is in |
| `.cjs` | `server/config/default.cjs`, `server/config/production.cjs` | the only CommonJS left. The `config` package resolves these two by name and `require`s them, so they cannot be ESM. `allowJs` exists for them and for nothing else |

`constants/languages/types.ts` holds the domain vocabulary below as real types — `Key`,
`Finger`, `Hand`, `Row`, `KeyType` — and the keyboard data files end in `satisfies Key[]`,
so those types are checked against the data rather than asserted over it.

- **`typescript` is pinned below 7 on purpose.** 7.0 is the native port and `typescript-eslint`
  does not accept it yet (`>=4.8.4 <6.1.0`), so taking it would mean no lint at all on the
  typed files — a bad trade for a codebase that has barely any.
- `types/styles.d.ts` is what makes `import styles from './x.module.scss'` typecheck, as
  `Record<string, string>`; nothing narrower is knowable, since the keys come from sass.
  `types/globals.d.ts` declares `BROWSER` and `window.PRELOADED_STATE`.
- `erasableSyntaxOnly` bans enums, namespaces and parameter properties — anything that would
  still need a compiler after the types are stripped. `verbatimModuleSyntax` then forces
  `import type` where an import is only a type, so erasure can never drop a real one.
- typescript-eslint is scoped by extension rather than applied globally — `**/*.ts`,
  `**/*.mts`, `**/*.cts`, `**/*.tsx`. Every new extension has to be added to both globs in
  `eslint.config.mjs`; tsconfig picks them up from `include` on its own.
- **`allowImportingTsExtensions` is on because `server/**` needs it.** Node's type stripping
  does not extend extensionless resolution: `import … from './controller'` will not find
  `controller.mts`, only `'./controller.mts'` will — and a directory import needs the whole
  `'./auth/index.mts'`. Every relative import in `server/**` therefore names its target's
  extension, and `tsc` only accepts that with this flag (which in turn needs `noEmit`, which
  is already how the config runs).

**`import` carries types; `require()` did not.** `moduleResolution: bundler` only resolves
`import`, so for as long as `server/**` was CommonJS every module it reached arrived as `any`
and the eight `@types/*` packages in `devDependencies` did nothing whatsoever. They work now,
and that is most of what the ESM conversion bought: express types its handlers and its
`Request`, socket.io its namespace, and drizzle infers every row type from the schema. One
hand-written stand-in went with the conversion — the construct signature `socket.mts` had to put
on `require('./Race.cts')` — and the first pass of real types found a live bug in the mongoose
user schema, which defaulted `keyboard` to `defaults.keyboard`, a path that does not exist.

What that leaves:

- **`server/types.mts` is the shared vocabulary** — `SessionHandler` / `SessionRequest` /
  `SessionUser`, `APIErrorOptions`, `FieldErrors` and the email-template types. It exports types
  and nothing else, so the file emits nothing and no one imports it for a value. The race mode
  has its own beside it, `controllers/modes/race/types.mts`.
- **No row type is written by hand.** `typeof texts.$inferSelect` is the text row and
  `getSettings`'s return type is the settings row — there is no interface for either to drift
  from, which is what the `MongoDoc = any` alias existed to paper over.
- **`SessionRequest.authUser` is optional**, because express declares `user` that way and a handler
  demanding it would not be assignable to `RequestHandler`. `controllers/api/authenticate.mts` is
  what actually guarantees it, so a handler behind it reads `req.authUser!`. The name is
  `authUser` rather than `user` because passport owned `req.user` while both stacks were mounted,
  and it stays that way now that it is unambiguously ours.
- **`server/config.mts` holds the one `require` left in the tree**, and the comment there says
  why: `NODE_CONFIG_DIR` must be set before the `config` package is first evaluated, and an
  import declaration is hoisted above every statement in its own module. A dynamic import
  expresses the ordering too, at the price of making most of `server/**` asynchronous. The same
  file declares `AppConfig` and wraps `config.get`, which is generic over a type it cannot
  infer — without the wrapper every call site would quietly read back `unknown`.
- **`server/database.mts` builds the pool as an import side effect**, and unlike the mongoose
  connection it replaced, *when* it runs no longer matters: `pg`'s Pool connects lazily on the
  first query, and drizzle carries the schema on the instance rather than registering models
  globally. The ordering that used to be spelled out in the body of `index.mts` — connect,
  *then* require the controllers — is nothing the import list has to preserve now.

**`declare` on a class field emits nothing**, and `Race` and `Racer` both need that: their
constructors are `_.defaults(this, options)`, and a real field declaration would be defined as
`undefined` ahead of the constructor body. For `Racer.type` that is not just noise — it would
shadow the `type()` method of the same name, and `socket.on('type', this.type.bind(this))`
would throw. The option has always been dropped rather than assigned; `declare` keeps it that
way. Fields the constructor genuinely assigns are declared normally.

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

Keyboard definitions in `constants/languages/*/keyboards/*.ts` are arrays of
`{ key, shiftKey, type, finger, hand, row, id }`, typed as `Key` in
`constants/languages/types.ts`. Only `key`, `id` and `finger` are always there:

| field | domain | absent on |
|---|---|---|
| `finger` | `index \| middle \| ring \| pinky \| thumb` | — |
| `hand` | `left \| right` | Space, which either thumb reaches |
| `type` | `letter \| number \| non-alphanumeric` | the seven keys that type nothing |
| `shiftKey` | any character | the same seven |
| `row` | `top \| middle \| bottom` | the number row and the outermost keys |

`row` is the three rows a touch typist reaches from the home position, not the rows of the
board — which is why 28 of english's 54 keys have none. `getIdsFromCharacter` maps a character
back to the ids that must be pressed, adding the opposite-hand Shift when it requires one.

## Typing loop

`useTypingLoop(typeChar, { attach })` (`blocks/Modes/useTypingLoop.ts`) returns
`keyDownHandler` (Space only, `preventDefault`) and `keyPressHandler` (everything else).
Both ignore events originating inside `.drop-down`, and both start the session clock on the
first keystroke of a mount and no later one. It zeroes the session statistic when the mode
unmounts, so a finished session's hits and typos don't follow the visitor into the next one.

`attach` defaults to true, which attaches both handlers to `document` for as long as the
component is mounted — what Syllable and Text want. Game passes `false`: its listeners
exist only between Start and game over, and its keypress goes through a wrapper that knows
which word is falling.

This was `Modes/ContentArea`, a base class each mode's typing area extended. Retiring it
is what let those modes become function components.

Those areas live in `Modes/<Mode>/Area/`, and the directory may not be called `Index`
again: it sits beside its parent's own `index.tsx`, and Windows resolves `./Index` to that
file instead — the mode then imports itself and answers 500. Nothing catches it but a
request, since both Vite builds succeed.

`keyPressHandler` returns the character, which is what `Game` compares against the word it
is showing. The character is passed through `normalizeString` first, because Enter arrives
from `String.fromCharCode(e.which)` as `\r` while a line break inside a text is stored as
`\n`.

`typeChar` (in `store/slices/main.ts`) is the keypad primitive and nothing more: it
resolves the character to key ids, calls `pressKeys` (plus `pressWrongKeys` when its
second `wrong` argument is true) and unpresses both after 100 ms.

**Which action owns the loop is the mode's decision, not `user.mode`'s.** Each mode hands
its own to `useTypingLoop` — `typeSyllableMode`, `typeTextMode`, or the plain `typeChar`
for Game and Race, which compare the character themselves. That action decides hit or
miss, advances the lesson or the text, tallies
through `addTouch`, calls `typeChar(char, !hit)` for the keypad, and after ten seconds of a
session pushes `processAddStatistic`.

`user.mode` looks like it should drive this and does not: it is written only by the Start
buttons and never updated on navigation, and a `switch` on it sat commented out inside
`typeChar` from 2019-12-27 (`bb3a16b`) until the loop was rewired. Don't reach for it here.

## Modes

Routed by `blocks/Modes/index.tsx`; the active mode also lives in `user.mode`.

- **`/syllable`** — generated lessons. Two sub-modes: *fingers* (progressive finger sets, sized
  by `setSize`) and *free* (a chosen letter set). `utils/generateLesson.ts` builds ~50-char
  lessons from the syllable corpus, preferring unused real syllables of length 2–4 and
  falling back to random letters.
- **`/text`** — user-supplied texts, CRUD, per-text typed position.
- **`/game`** — "flying words" game (`blocks/Modes/Game/`).
- **`/race`** — multiplayer, Socket.IO. Incomplete; see below.

Shared UI: `Modes/Keypad` (on-screen keyboard highlighting pressed/wrong/next keys),
`Modes/Actions` (metronome + live statistic), `blocks/Slider` (a Radix Slider behind an
rc-slider-shaped API — `min`/`max`/`step`/`defaultValue`/`onChange`/`vertical`, plus a
boolean `marks` that labels every step, since Radix has no marks of its own). A vertical
slider gets no height from `static/styles/blocks/_slider.scss`; the consumer must set one.

Other routes: `/` (Home), `/authorization`, `/verify`, `/options`, `/statistic`, `/help`,
`/settings` (behind `PrivateRoute`), `/404`.

## Server

`server/index.mts` wires **better-auth** → `express.json` → `express.urlencoded` →
cookie-parser → favicon → `/robots.txt` → static `dist/` → `server/controllers` → SSR catch-all
→ `server/errors.mts`. Express 5 ships body-parser as `express.json`/`express.urlencoded`, so the
standalone dependency is gone.

**better-auth being first is load-bearing.** It reads the request body itself, and an
`express.json()` ahead of it leaves the auth client hanging — a silent stall, not an error, so
nothing points at the cause. Its mount is `app.all('/api/auth/{*splat}', toNodeHandler(auth))`;
the wildcard has to be named for the same path-to-regexp 8 reason as the catch-all below.

Its instance is `server/auth.mts`, its four tables `server/authSchema.mts`, and it reads
**`BETTER_AUTH_SECRET` from the environment** (deliberately not from `default.cjs`, which is
committed). Two of its options are there for reasons worth knowing: `requireEmailVerification`
is what the old `users.active` gate was, and `databaseHooks.user.create.after` creates the
settings row with the account so that a plain page render never performs an insert.

**better-auth requires an `Origin` header** and answers `403 MISSING_OR_NULL_ORIGIN` without one
— its CSRF protection. A browser always sends it on a non-GET; `curl` and bare `fetch` do not, so
a script driving the API has to set it, and a test server has to run with a `publicUrl` matching
its own port or `baseURL` will not match what it sends.

The catch-all is `app.get('/{*splat}')`, not `app.get('*')`: express 5 parses routes with
path-to-regexp 8, where a bare `*` is a syntax error and a wildcard must be named. The braces
make the segment optional — `'/*splat'` alone matches every path **except** `/`.

`/robots.txt` is generated, not a file, and it sits **before** the static and vite middleware
on purpose — either of them would otherwise answer from `public/` and win. It follows the
`allowIndexing` config key, which is `false` in `default.cjs` and reads `ALLOW_INDEXING` in
`production.cjs`. Closed is the default in both, so a forgotten environment variable cannot
open the site by accident.

The SSR catch-all sets `X-Robots-Tag: noindex, nofollow` whenever `allowIndexing` is off, the
response is a 404, or the path is in the `neverIndexed` list (`/settings`, `/statistic`,
`/options`, `/verify`, `/404`) — those stay closed even once the site opens, since they are
personal pages or carry a token. `robots.txt` only asks a crawler not to fetch; the header is
what keeps a page out of the index when someone links to it from outside.

**Head metadata has no library.** React 19 hoists `<title>`, `<meta>` and `<link>` rendered
anywhere in the tree — with `renderToString` they come back as a prefix of the returned
string, ahead of the app's own markup. `splitHead` in `server/index.mts` cuts that prefix off
and drops it into `<head>`, and the rest goes into `#root`. That is the whole of what
`react-helmet` used to do here, so the dependency is gone; it had also stopped declaring
React 19 support.

Metadata is plain JSX, no wrapper — `<title>…</title>` inside a component is enough — but
**exactly one component may render a `<title>`**, because React hoists every one it finds and
does not deduplicate them. That component is `blocks/Meta/index.tsx`, rendered once from
`App`. It looks the current pathname up in `constants/meta.ts`, whose table holds a title and
a description per route, longest matching prefix wins, and no match means the 404 page — which
is correct by construction, since `Modes` renders `NotFound` for every path the table omits.
Adding a route means adding a row there.

Three kinds of head content, three places, and the split is deliberate:

| what | where | why |
|---|---|---|
| `charset`, `viewport`, the Google Fonts link | shell | never varies by route |
| `canonical`, `og:url`, `og:site_name`, `og:type`, `twitter:card` | shell | absolute or invariant; the public origin (`publicUrl` in config) is a deployment fact the client bundle never needs, so hydration has nothing to disagree about |
| `title`, `description`, `og:title`, `og:description` | `blocks/Meta` | per route, and must follow client-side navigation |

`publicUrl` is empty when `PUBLIC_URL` is unset in production, and then `canonical` and
`og:url` are omitted rather than emitted with an `undefined` origin. There is no `og:image`
yet — nothing in `public/images` is a suitable 1200×630 card.

The prefix ordering React emits hoisted tags in is not a documented contract, so `scratchpad`
keeps a `meta.js` harness: one `<title>` per route and in `<head>`, nothing hoistable left in
`#root`, titles unique across routes, canonical matching the url, no duplication after
hydration, and the title changing on client-side navigation.

An unknown url renders `NotFound` in place with a real **404**. It used to `<Redirect
to="/404">` instead, which answered 301 — telling a crawler the url had permanently moved to
an error page, and hiding the mistyped address from the user.

**`blocks/serverResponse.tsx` is how anything in the tree reaches the express response**, and
it exists because react-router 7 deleted the channel that used to do it. v5 hung a mutable
object off `StaticRouter`; `NotFound` wrote `statusCode` onto it and `<Redirect>` wrote `url`,
and `render` in `server/index.mts` read both back after `renderToString`. v7's `StaticRouter`
has no `context` prop at all, so the object now travels down as ordinary react context —
`server/entry.tsx` provides it, and `render` reads exactly the same two fields it always did.
Two components consume it and both are no-ops in the browser, where the context is `null`:
`Status` sets the code, and `Redirect` — ours, not the router's, which has none — falls back
to `<Navigate replace>` on the client. Writing during render is the mechanism, not a slip: the
render is synchronous and there is no later moment. It is wrapped in a plain function because
the react-compiler `immutability` rule fires on a direct assignment to a hook's return value.

REST routers, all under `/api` (`server/controllers/api/index.mts`):

| Mount | Routes |
|---|---|
| `/api/auth` | better-auth's own, mounted separately in `index.mts` — sign up/in/out, verify, reset, change password, delete account |
| `/api/user` | `GET` the hydration payload, `PATCH` the settings |
| `/api/text` | text mode CRUD; `PATCH` takes `select`, `refresh`, `change-text`, `type` |
| `/api/syllable` | syllable mode options |
| `/api/statistic` | `GET` the two aggregated row sets for a filter, `POST` a session |

**Every one of ours sits behind `controllers/api/authenticate.mts`**, which asks better-auth for
the session behind the request and hangs the account on `req.authUser`. Sessions are rows in
`session`, so authenticating is a lookup rather than a signature check and a logout is a delete.
`fetchJSON` in `store/slices/fetch.ts` sends the cookie and clears all app data on a 401 —
prefer it over raw `fetch`. There is nothing to retry: better-auth renews its own session.

The routers hold almost no logic. The queries live in `server/queries/` — `statistic.mts`,
`texts.mts`, `settings.mts` — and each was written and checked against real rows before anything
routed to it. **`settings.mts` is where the two whitelists are**, and they are the point of the
module as much as the queries: the controllers this replaced wrote whatever arrived
(`user.set(body)`), so a settings request reached fields no form owns.

Errors: throw `APIError` (`server/utils/APIError.mts`); `server/errors.mts` normalizes those into
JSON. It used to normalize mongoose's `ValidationError` too; nothing produces one now — the
controllers validate what they accept and postgres refuses the rest with a constraint.
`readme.md` documents the intended status-code semantics.

Schema: two files, and the split is deliberate. `server/authSchema.mts` holds better-auth's four
tables (`user`, `session`, `account`, `verification`) — its contract, regenerated when the
library or its plugins change, so nothing of ours belongs in it. `server/schema.mts` holds ours
(`user_settings`, `texts`, `typing_sessions`, `presses`), all hanging off its `user` by a `text`
foreign key, because better-auth generates string ids rather than uuids.

Both are registered on the drizzle instance in `server/database.mts`, which is where the adapter
looks its tables up — and **the adapter finds a column by the javascript property, not the SQL
name**, which is why the properties stay camelCase while the columns are snake_case.
`drizzle.config.mts` must list both files or a diff silently omits one.

**Get better-auth's expected shape from the library, never from a doc page:**
`node -e "import('better-auth/db').then(m => console.log(m.getAuthTables({})))"`. The Drizzle
adapter page, for one, names a package (`@better-auth/drizzle-adapter`) that is not the import
path to use (`better-auth/adapters/drizzle`).

`typing_sessions`, not `sessions`: better-auth owns a `session` table for logins, and two names
a letter apart meaning entirely different things is a trap in the drizzle exports.

Mail: nodemailer over Gmail OAuth2, templates in `server/email-templates/`. Send through
`server/utils/sendMail.mts`, never `transporter.sendMail(opts, cb)` — the callback runs on
nodemailer's own stack, so an `APIError` thrown inside it misses the promise chain and reaches
`process` as an uncaught exception. The committed credentials are dead, so this is not
hypothetical: signing up used to kill the server rather than answer 503.

The templates compile **synchronously** at import. They used to be read with `fs.readFile` and
assigned from the callback, which left every one undefined for the first tick or two — and the
call sites guard with `?.`, so a request landing in that window sent no mail and said nothing.

Two templates, `email-verification` and `password-reset`, both taking better-auth's `url`
verbatim. Neither mails a password: the visitor chooses their own, which is what retired
`getRandomPassword` and the plaintext `newPassword` column along with the three templates that
built `origin` + `token` themselves.

Config: the `config` package, reached only through `server/config.mts` — which forces
`NODE_CONFIG_DIR` to `server/config`, declares `AppConfig`, and exports the typed `get` every
call site uses. `default.cjs` holds dev values; `production.cjs` reads `env.dbhost`,
`env.dbuser`, `env.dbpassword`, `env.secretkey`, `env.PORT`. Both are CommonJS because the
`config` package `require`s them by name, and both ports go through `Number()` there since
`AppConfig` declares them as numbers. Deploy target is Heroku (`Procfile`, `heroku-postbuild`).

## Race mode (work in progress)

Socket.IO on namespace `/races`. The handshake asks `getSessionUser` for a better-auth session
and falls back to the `tt_anonymous` cookie for someone watching without an account
(`server/controllers/modes/race/socket.mts`) — it used to decode a `tt_access` JWT and tell an
expired one apart by its error name, where a session either exists or does not. Races live **in a
module-level in-memory array** — they don't survive a restart and won't work across dynos.

Client→server events: `get active race`, `get race`, `quick start` (all callback-style).
Server→client: `registered`, `move` (status + optional counter/users), `error`.

`Race` (`Race.mts`) is a status machine: `created` → `waiting at least one more racer` →
`waiting for racers` (2 s countdown) → `final countdown` (3 s) → `start` → `ongoing`
(polls progress every 500 ms) → `endend`. A `Racer` gets a random unused transport icon from
`server/utils/transports.mts`. Idle races self-destruct after 1 hour.

Unfinished here: `'endend'` is the literal status string used throughout (a typo, but load-bearing
— don't rename it in isolation); `Race.end()` has `// todo: save race to database`; the Laps tab
is placeholder markup with a hardcoded list. The debug `console.log`s are gone — `server/**` has
none left, so a new one shows up in review rather than hiding among others.

## Language corpora

`constants/languages/<lang>/` holds `syllables.json` (frequency maps for lengths 2/3/4),
`nouns.json`, and `racesTexts.json`, aggregated in `constants/languages/index.js` into
`languages` (corpora) and `keyboards` (layouts tagged with their language).

`utils/parser.mts` (`npm run parser`) regenerates `syllables.json` and `nouns.json` by scraping
`Special:Random` from en/ru Wikipedia for 10 minutes, keeping syllables seen >2 times and nouns
>3 times. It **overwrites** those files — but only on the success path, so a run that fails
throughout writes nothing. It sends no `User-Agent` and does not back off, which is enough to
earn a `429` with a `Retry-After` of ~17 minutes in half a minute of testing; the whole run is
then wasted. `server/getSyllables.js` used to sit beside it as an older, syllable-only copy
writing to a stale path (`constants/syllables.json`); nothing required it and it is gone.

The corpus is a frequency map, but nothing reads the frequency: `generateLesson` turns each
length into a flat list and draws from it with `_.sample`, so every syllable the chosen letters
can spell is equally likely. The `quantity` field is carried and never used.

## Known issues

- **Committed secrets.** `server/config/default.cjs` contains a real-looking Gmail address,
  OAuth client id/secret and refresh token in plain text, plus `secretKey: 'white cat'`.
  They're in git history. Rotate them; don't copy the pattern — the database credentials and
  `BETTER_AUTH_SECRET` deliberately come from the environment instead.
  `secretKey` itself is now read by nothing: it signed the JWT pair.
- **The Gmail credentials are dead**, so mail cannot actually be sent locally. What the
  callbacks do with it *can* be checked — stub `transporter.sendMail` in-process — but only in
  the same process, which a test driving a separate server over HTTP is not.
- `.env` exists but is empty and nothing reads it (`dotenv` isn't a dependency, though node 24
  could read it with `--env-file-if-exists`). It is **not** in `.gitignore`, so do not put a
  secret in it without adding it there first.
- **The site is closed to crawlers, deliberately** — it isn't finished, and `allowIndexing`
  is `false` everywhere. Don't flip it without asking. The metadata behind it is ready:
  per-route titles, descriptions, canonical and OG tags all exist. What is still missing
  before opening is a `sitemap.xml` and an `og:image`.
- `task.js` at the repo root is an unrelated algorithm scratch file (XOR-indexed sequence
  queries). Not part of the app; safe to ignore.
- `blocks/PureString.tsx` and `blocks/NavLink.tsx` sit directly in `blocks/` rather than in
  a directory of their own — the one-directory-per-component rule isn't universal for leaf
  helpers.
- **Nothing links to the settings pages.** Every stale *target* is fixed — the links that
  still pointed at the pre-`/mode/` layout, and the Start buttons that pushed `/` — but no
  menu entry points at `/text/list`, or at any mode's settings (`/syllable/fingers`,
  `/game/flying-words`, …). The header offers each mode's own page and nothing below it, so
  those pages are reachable only by typing the url. Adding that entry point is a UI decision
  rather than a stale-link fix, which is why it was left out of the router work.
