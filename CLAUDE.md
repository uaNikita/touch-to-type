# CLAUDE.md

Guidance for working in this repository.

## What this is

`touch-to-type` — a touch-typing tutor. Isomorphic (server-rendered + hydrated) React 19 +
zustand app on **react-router 8 in framework mode**, with an Express/PostgreSQL backend and a
Socket.IO multiplayer "Race" mode. Supports English and Russian keyboard layouts (incl. a
Russian typewriter layout).

~15k lines of code (plus ~3k of scss), and **six test files**: `store/index.test.ts` (over
the store's actions, the layer SSR never reaches and the browser is otherwise the only way to),
`constants/learn.test.ts` (over the learn mode's progression rules, which the browser and
the server both run and so must not be able to disagree about),
`constants/metrics.test.ts` (over what a finished run is reported as, which Learn and Practice
both read out and so must mean the same thing in either — and over the accuracy inside it, which
Race reads off a lane and so must reach by a second road without arriving somewhere else),
`app/routes/statistic/rows.test.ts` (over the chart arithmetic, which has to agree with
what postgres answers, and over the filter's two directions, which have to agree with each
other), `constants/race.test.ts` (over the identity a racer is handed, where the load-bearing
part is that no two on one track can be the same animal, and over the ranking, which the result
screen and a saved result both have to read the same way) and
`server/controllers/modes/race/Race.test.mts` (over the race lifecycle, where every failure is
a race that hangs rather than a value that comes out wrong — the only one of the six that is
about *timers*, and it also pins who a finished race is written down for, and the lobby's two
clocks: that a race nobody else joined starts anyway, that a second racer brings the start
forward rather than pushing it back, that no arrival can push it past the long clock, and that a
racer leaving takes both their lane and the short clock with them). None of them
renders a component, and only the last reaches server code.
Nothing else is covered: no component renders, no route, no live socket. Verification outside
them is still manual — run the app, or at minimum `npm run lint`.

**`vitest.config.mts` declares two projects, and the split is what decides
`import.meta.env.SSR`.** Vitest derives the transform mode from the environment: node means
ssr, and the two isomorphic guards (`processAction` in the store, `requestJSON` in
`utils/api.ts`) then short-circuit —
so under a single node project no test could reach the half of the store that writes a cookie,
and one that asserted on it would pass without executing it. Anything isomorphic therefore
belongs to the **`browser`** project (jsdom, over `app/` `constants/` `store/` `utils/`), where
`SSR` is false and those writes land in a real if virtual document — `store/index.test.ts` reads
`document.cookie` back. **`server`** (node, over `server/**/*.test.mts`) is for the half node
runs itself, where ssr semantics are the honest ones — the race lifecycle is what finally moved
into it, since a status machine driven by timers is exactly the thing the browser project has
no honest way to hold. A new project must spread the shared `...aliases`, which is the one place
a path alias can silently go missing.

**CI is `.github/workflows/ci.yml`**, on every push to master and every pull request: install
with `--immutable`, then lint, typecheck, test and `react-router build`. Two things it does that
`npm run build` does not, and both are deliberate:

- **`yarn lint --max-warnings=0`**, only there — a `console.log` while debugging should not stop
  you locally, and should stop a merge.
- **A grep over `build/client` for `drizzle-orm`, `nodemailer`, `NODE_CONFIG_DIR`, `PGPASSWORD`,
  `MAIL_CLIENT_SECRET` and `BETTER_AUTH_SECRET`.** This is the one check neither lint nor `tsc`
  can make. Route modules import server code at the top level — `root.tsx` reaches
  `server/config.mts`, the statistic page reaches `server/queries/` — and what keeps it out of
  the browser is react-router stripping the loader and vite then tree-shaking what only it used.
  That holds until one *value* from a server module is read by a component, and then credentials
  ship silently. better-auth is left off the marker list on purpose: its own browser client is a
  plausible future import.

It needs no database — both test projects are pure, and neither the typecheck nor either vite
build evaluates a module that connects to postgres.

**`readme.md` is the other document, and the split is intentional**: it owns getting started —
prerequisites, a docker one-liner for postgres, the command table, and a symptom → cause table
for the failures that look like nothing. This file owns architecture and conventions, and says
*why*. When a fact belongs to both (the port, `PGPASSWORD`, the two `SERVE_BUILD`/`NODE_ENV`
switches), readme states it and this file explains it — check both when one changes.

Written in early 2021 and being modernized incrementally: the build moved from webpack to
Vite, React went 17 → 19, `redux-form` gave way to `react-hook-form` and the airbnb/eslintrc
lint setup to an ESLint 10 flat config, `react-router` went 5 → 7 → 8 and then from declarative
routes to framework mode, the store went from redux + Immutable.js to zustand + plain objects,
and MongoDB with mongoose 5 gave way to PostgreSQL with drizzle while a hand-rolled JWT stack
gave way to better-auth sessions. Two product changes sit among all that plumbing. The text
mode became **Practice**, a drill over a catalogue the app ships, and lost the crud that let a
visitor keep texts of their own. The syllable mode became **Learn**, which walks the alphabet a
letter at a time and builds each lesson out of real words weighted towards the letters the
visitor is weakest on — it lost both its sub-modes and every option they had, because what a
lesson contains is now a consequence rather than a choice. See [Known
issues](#known-issues) before assuming anything is finished.

## Commands

**The scripts are `package.json`'s, and `readme.md`'s command table is where they are written
out.** What follows here is only what needs a reason rather than a description — a partial second
copy of that table is how the two documents drifted apart last time.

**No build step in development.** A fresh clone runs on `yarn install` then `npm start` —
`build/` is not involved. Vite is created in middleware mode inside `server/index.mts`, serves
the client modules, and loads `server/app.mts` — the express app, and the entry of the ssr
build — through `ssrLoadModule` on every request, so an edit to any component *or to the app
itself* shows up on the next reload with no restart and no rebuild.

**There is no `--watch` on it either, and that is a decision rather than an omission.** Vite
picks up every edit on its side by itself, so all a watcher bought was the socket.io half, which
is on node's side of the split and only re-attaches on a restart — restart that by hand, it is
the rarer edit by far. What it cost was worse: node's watch mode restarts the child, and a
restart that lands while the process is still starting closes the port again, so the browser
gets *"This site can't be reached"* rather than a slow page. Measured on 2026-08-16: a watcher
started at 7:16 whose child was still being recreated at 7:40, twenty-four minutes with nothing
listening. Nothing under `server/` had changed — a `fs.watch` over that directory recorded no
event in the same window, so what node reacted to was never identified, and that is precisely
why the flag is gone rather than tuned.

**`npm start` carries `--conditions development`, and without it every page is a 500.**
`react-router`'s package exports name a `development` condition, vite's dev server resolves it,
and node resolves `default` — so `server/app.mts`, which node's own resolution reaches, would
build its `RouterContextProvider` from a *different copy of the library* than the request
handler checks it against. The error says only *"Invalid `context` value provided to
`handleRequest`"*, which points nowhere near the cause. `NODE_ENV=development` rides along with
it for the same reason vite wants it.

**If you put a watcher back, `--watch` bare is the one form that cannot work.** It follows every
file the process loads, which once Vite is in the graph means most of `node_modules` — and Vite's
dep optimizer writes into `node_modules/.vite/`. Each write restarts the server, each restart
makes the optimizer write again, and it never serves a request: measured 69 restarts and zero
responses. `--watch-path=./server` is what that was scoped to, and it is what the paragraph above
had to remove anyway. `SERVE_BUILD=1`, which never constructs Vite, restarts zero times under
bare `--watch`.

**Two switches that look like one.** `SERVE_BUILD=1` makes the server use `build/` — the built
`build/server/index.js` plus `express.static('build/client')` — instead of Vite. `NODE_ENV`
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

**`.env` is where those live locally**, and `server/config.mts` loads it — that file rather than
a flag in `package.json`, because it is the door every entry point already goes through
(`server/index.mts`, the seed, and `drizzle.config.mts`, which imports it for the credentials).
`.env` is gitignored and optional: a deployment sets real environment variables and has no such
file, and a variable already in the environment wins over one written there — node's own rule for
`--env-file`, which `process.loadEnvFile` follows. `.env.example` carries the names and no values.
Nothing is loaded until something imports `config.mts`, so **a value only reaches `pg` because
`database.mts` imports it first**; keep it that way.

A wrong credential surfaces in one place and it is not an obvious one: an anonymous visitor
never touches postgres until **`/practice`** asks for a text, so the whole app looks healthy and
that one page answers *"Failed query: select … from texts"*. Drizzle's message keeps the real
cause on `error.cause`, so read the terminal rather than the page.

Migrations live in `server/migrations/` and are `drizzle-kit`'s: `npm run db-generate` writes
one from the schema, `npm run db-migrate` applies it. Both need `--config=drizzle.config.mts`,
which the scripts pass, because drizzle-kit only looks for `drizzle.config.{ts,js,json}` on its
own. It also **cannot generate without a TTY when a diff both drops and creates** — it asks
whether that is a rename, and the error names the prompt rather than the cause
(`promptColumnsConflicts`, "Interactive prompts require a TTY terminal"). This is true of columns
as much as of tables: reshaping `texts` from three columns into three others had to be split into
two generate steps, one dropping and one adding. There is no flag for it.

Editing a generated migration by hand is fine and sometimes necessary — `0002` carries a
`DELETE FROM texts` that no diff would produce, because the three new columns are `NOT NULL` with
no default and could not be added over the rows that were there. Say why in a comment; the
snapshot stays valid as long as the *schema* has not changed.

The app serves on **port 5550**, and in development the HMR websocket shares it.

Package manager: **Yarn 4.18** (`.yarnrc.yml`, `nodeLinker: node-modules`), with `yarn.lock`
committed and no zero-installs.

**There is one `resolutions` entry, and package.json cannot say why, so it says it here.**
`@esbuild-kit/core-utils/esbuild` is pinned to `^0.25.4` to get GHSA-67mh-4wv8-2f99 (esbuild
`<=0.24.2`: any website can read a response out of its dev server) off the tree. It arrived
through `drizzle-kit`, which still depends on `@esbuild-kit/esm-loader` — deprecated, merged
into `tsx`, which drizzle-kit *also* depends on and actually uses: nothing in its shipped code
references `@esbuild-kit` at all, so the vulnerable esbuild was installed and never loaded.
Pinning is not a workaround for a broken upgrade, then — 0.31.10 is the current release and it
still carries the dead dependency. The pin also makes the tree *smaller*: core-utils now shares
the 0.25 esbuild drizzle-kit was already on, so the whole 0.18 copy is gone. Drop the entry when
drizzle-kit drops the dependency, and check with `yarn npm audit --recursive`; the two
`@esbuild-kit` lines it still prints are deprecation notices rather than vulnerabilities.

`engines` asks for **Node ≥ 24.8**, and every part of that is load-bearing: nothing polyfills
`fetch` any more; eslint 10 refuses to run below `^20.19 || ^22.13 || >=24`; and **type
stripping runs `.ts` directly, unflagged and without a warning**, which is what lets
`server/**` be typescript at all — it is the one part of the tree no bundler touches. Heroku
has no version pinned anywhere else, so this field is what keeps the dyno off an older one.

Node runs `server/index.mts` with no transpile in front of it — `npm start` and the `Procfile`
both point at that file. What it loads from there differs: vite's module graph in development,
`build/server/index.js` under `SERVE_BUILD`.

**`package.json` says `"type": "module"` and the whole tree is ESM.** `server/**` was
CommonJS until it wasn't; the only `require` left in it is the one in `server/config.mts`,
and the only CommonJS files anywhere are the two the `config` package loads by name. See the
extension table under [TypeScript](#typescript) for what each extension is doing.

## Build pipeline

**One command builds both halves.** `react-router build` runs vite twice, once per
environment, and `vite.config.mjs` only has to say what is different about each:

| Environment | Entry | Output | Notes |
|---|---|---|---|
| `client` | react-router's own `entry.client.tsx` | `build/client/assets/*-<hash>.{js,css}` + `public/` copied verbatim | one chunk per route, so a page loads what it needs |
| `ssr` | `server/app.mts` | `build/server/index.js`, which exports `app` | deps stay external except `react-day-picker` |

The ssr entry is **the express app**, not a react entry — that is the whole of why one module
graph covers the request. The route modules reach it through
`virtual:react-router/server-build`, which react-router's plugin resolves.

There is no `index.html` and no manifest to walk: `app/root.tsx` renders the document, and
`<Links />` and `<Scripts />` emit the stylesheet, modulepreload and module tags that
`readAssetTags` used to assemble by hand out of `dist/.vite/manifest.json`. In development
the same components emit source urls instead, plus react-router's own hmr runtime — nothing
injects a preamble into a string of html any more, and `splitHead` is gone with it.

`build/server/index.js` is only loaded when `SERVE_BUILD` is set, and `server/index.mts` is
the one file that needs it — through `await import(bundlePath)` with the path in a *variable*,
for the reason the comment there gives.

**`import.meta.dirname` no longer means what it used to in `server/**`.** Anything the ssr
build reaches is bundled into `build/server/assets/`, so a path resolved from the module's own
directory points at the bundle rather than at the source tree. Two places read files that way
and both now resolve from `process.cwd()` instead: `server/config.mts` finding
`server/config/`, and `server/email-templates/index.mts` reading the two html files. Every way
the process starts runs from the project root — `npm start`, `start-prod`, the `Procfile`,
drizzle-kit — so cwd is the reliable anchor. `server/index.mts` still uses
`import.meta.dirname` and is right to: node runs that one itself.

`import.meta.env.SSR` is what tells a render from the browser, in the two isomorphic guards in
`store/slices/`. It replaced a `BROWSER` global defined per vite environment, which had to be
declared in `types/globals.d.ts`, taught to eslint as a global, and defined a third time for
vitest — none of which the framework's own flag needs.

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
the server bundle. Its own dependencies (`date-fns`, `@date-fns/tz`) stay external.

### Routes and types

`react-router.config.ts` sets `appDirectory: 'app'`, and `app/` holds three things: `root.tsx`,
`routes.ts`, and the two directories the tree is split into. `routes/` is where a page *lives* —
not a re-export pointing at one somewhere else — and its directories are named after the urls
they answer, so `app/routes.ts` and the tree beside it say the same thing twice on purpose. One
filename in there is not a url segment: `layout.tsx`, a component around its children, which
`layout()` adds without a path — a section's submenu and the pages it frames are both that. There
was a second, `tabs.tsx`, and only race ever had one, because its own `layout.tsx` was spoken for
by the socket; it went out with the submenu it drew. A param directory would be written
`$raceId`, react-router's own spelling, though nothing resolves it by convention and there is
none left in the tree — `app/routes.ts` names every file explicitly.

**`appDirectory` may not be `'.'` again, and that is the expensive kind of load-bearing.**
react-router watches `[root, appDirectory]`, and its ignore rule keeps any path whose directory
sits under `appDirectory` — so with the repo root as the app directory nothing is ignored at all,
`node_modules` and `build/` included. Two things follow: the startup walk takes tens of seconds,
and every file vite's dep optimizer writes counts as an app file appearing, which reloads the
config and invalidates the ssr module graph *mid-render*. `react-router.config.ts` carries the
measurements. The built server was never affected — it constructs no watcher.

Components live beside the routes in `app/components/`, reached through the one alias that
points into `app/`. A component may not import a route module, which is what the one thin route
module left in the tree is for: `routes/not-found` owns the status and hands the drawing to
`components/NotFound`, because `components/NotFound/boundary.tsx` renders it as well. There was
a second — `routes/authorization/sign-in` handed its form to `components/SignInForm`, because the
header rendered the same one in a drop-down — and the form moved into the route module when that
drop-down went, so all four authorization pages are now written where they are answered.

**The five pages outside the header are one screen, and `components/AuthPage` is it.** A kicker,
a heading and half a paragraph on the left; a hairline; the form on the right — the four under
`/authorization` and `/verify` differ only in what fills those four slots, so each of them is a
call with `label` · `title` · `intro` · `nav` and its form as the children. Three things about
it are decisions rather than markup:

- **The heading changes with the state and the shell does not.** *Check your inbox* is the same
  screen as *Reset your password* with a different sentence in it, so a sent link, an
  unconfirmed address and a finished reset are all a different `title` and `intro` rather than a
  page of their own. Which is what makes the `<h1>` per page still exactly one.
- **The top row's link is the page's**, passed in as `nav` — it is the way out of *this* screen
  (`New here?`, `Already have an account?`, `Back to sign in`), and a layout guessing it from
  the pathname would be a table of urls kept beside the one in `app/routes.ts`. That is the
  whole of why the section's layout is `meta` and an `<Outlet />` now.
- **Its stylesheet is global, like `components/RenderField/field.scss` and for the same
  reason**: half of what it sets belongs to the shared field, whose class names come from there
  — the label restacked as a kicker, the hint moved back into the flow — and three of its own
  classes (`__field-link`, `__alert`, `__submit`) are the pages' to reach for.

*Continue with Google* is `components/AuthPage/GoogleButton`, under the submit on the two forms
that have one and drawn only when the server says the provider exists — see
[Server](#server) for the whole of what that turns on. The mock's Terms line has no
counterpart: there is no such page to link to, and what it would have said is a paragraph on
`/privacy` instead.

**Every page carries a `<main>` and exactly one `<h1>`.** `routes/layout.tsx` wraps its
`<Outlet />` in one, which covers everything under the header — there was no landmark to skip
it with at all. The five pages outside the header do not get theirs from a layout:
`components/AuthPage` renders it, because the top row's link differs on every one of them and
because `/verify` is the same screen from outside `routes/authorization` altogether — which is
also what left that layout with nothing in it but the section's `meta`.
`.layout > main` in `_layout.scss` passes the column flex through, because the
pages were written as direct children of it. The heading rule is why `ModeHead` draws the mode's
name as an `<h1>` (a `<span>` left the three typing screens with no heading whatsoever) and why
`/statistic` grew one over its filters, where the charts were a run of `<h3>`s under nothing.
A page that wants a boundary of its own exports one: `routes/practice` does, so a failed request
for the next passage stops at the mode rather than taking the header down with it at the root.

`react-router typegen` (which `npm run typecheck` runs first) writes a mirror of the route tree
into `.react-router/types`: one `+types/` directory per route module, plus the declaration for
the virtual server build. `rootDirs` in `tsconfig.json` is what makes
`import type { Route } from './+types/index'` resolve from beside the route it describes. The
directory is generated, gitignored and eslint-ignored — regenerate it, never edit it.

### Path aliases

**`tsconfig.json` is the only place they are declared.** `paths` there names five, all
lowercase — `components/` (which points at `app/components/`) · `constants/` · `static/` ·
`store/` · `utils/` — and four consumers read that one table:

| consumer | how |
|---|---|
| both vite builds and the dev server | `resolve.tsconfigPaths: true` |
| vitest, both projects | the same option, spread from a shared `aliases` in `vitest.config.mts` |
| `tsc` and the editor | natively |
| eslint | `createTypeScriptImportResolver` in `settings['import-x/resolver-next']` |

Adding an alias is therefore one line — with one place it can drift: `vitest.config.mts` is its
own config and inherits nothing from `vite.config.mjs` (react-router's plugin transforms route
modules and has no business running in a test), so each project has to spread `...aliases` by
hand, and one added without it loses every alias silently.
`import-x/no-unresolved` is on because of that resolver: an import of a file that moved is a
lint error now, not a build one — and the check is case-sensitive, so `Components/Loader` fails
on Windows too. Its one exception is `virtual:react-router/*`, which the vite plugin resolves
and no file on disk answers for.

The bare form is listed only for `store` and `utils`, the two directories with an index;
`from 'components'` resolves to nothing and is meant to. Nor is there a bare `constants`, which
would shadow the deprecated node builtin of that name.

`resolve.tsconfigPaths` is vite 8's own option — `vite-tsconfig-paths` does the same job and
vite logs a notice asking you to drop it. It is **not** a `resolve.alias`, which would
rewrite the prefix unconditionally, in a dependency's imports as much as in ours: the
mapping applies only to importers the tsconfig's `include` covers. A scratch entry written
into `build/` therefore has to import relatively — `build` is excluded.

Use aliases for cross-directory imports; relative paths for siblings.

**`server/**` is split down the middle, and only one half may use an alias.** Everything the
ssr build reaches through `server/app.mts` goes through vite, so `hydrateStore.mts` and
`loadContext.mts` import `store`, `utils` and `constants` by alias like anything else.
Everything node loads itself — `index.mts`, `server.mts`, `config.mts`, `database.mts`,
`auth.mts`, `controllers/**`, `queries/**`, `seed/**`, the race sockets — may not: nothing rewrites the
prefix for node, and most of that half is reachable from the sockets, which node imports
directly. When in doubt, use a relative path; it works on both sides.

There is deliberately **no `server/*` alias**, for that reason: it would read better in the two
or three route modules whose loader reaches the server, and it would be a trap everywhere else.

## SSR + state hydration flow

This is the least obvious part of the codebase. **The store is the root route's loader data**,
and the chain that gets it there has three links:

1. `getLoadContext` in `server/app.mts` puts a *thunk* into the router context under the
   `preloadedState` key from `server/loadContext.mts`. A thunk because that function runs for
   every request — including the data request a client-side navigation makes — while only the
   root loader wants this, and building it costs a session lookup, the account's settings and
   a generated lesson.
2. `hydrateStore(req, res)` (`server/hydrateStore.mts`) is what the thunk calls, and it is the
   old `render` prologue verbatim:
   - reads cookies `tt_anonymous_id` and `tt_anonymous_state`, and asks `getSessionUser` for the
     better-auth session behind the request's own headers. There is no auth cookie of ours —
     the session cookie is better-auth's, and httpOnly;
   - builds initial state with `mergeState` (`utils/index.ts`), merging `defaults` ←
     `tt_anonymous_state` (LZString-compressed JSON of anonymous user state). Arrays replace
     rather than merge. The leading `{}` in `objectsToMerge` is what keeps the store from
     *being* `defaults` when nothing overrides it. **The cookie is read through `decode` in
     `utils/anonymousState.ts`, and so is the browser's own read** — a value that arrives from
     outside, that a visitor can edit and an old version of the app could have written, must
     mean one thing on both sides. The browser's read had no guard at all: LZString answers
     `null` for a string it did not write, `JSON.parse(null)` is `null` rather than a throw, and
     `_.set(null, …)` then does nothing — so one bad cookie stopped an anonymous visitor
     keeping anything, silently and for good. `utils/anonymousState.test.ts` pins the four ways
     it can be bad;
   - with a session → `setData(await hydrationPayload(authUser))`, the same payload
     `GET /api/user` answers with, built from the database rather than fetched. Otherwise mints
     an anonymous token and sets `tt_anonymous_id` — through `res.cookie`, which is exactly the
     kind of server-generated value `getLoadContext` exists to pass along;
   - `init(store.getState)` (`store/bootstrap.ts`) — loads keys for the active keyboard and
     generates the learn mode's first lesson;
   - `serialize(store)` — the six data slices, without the actions.
3. `app/root.tsx` builds the store the tree actually uses with
   `useState(() => createAppStore(loaderData.state))`, and renders `StoreContext` around the
   tree with it — react 19 renders a context itself, so there is no provider component. The same
   component runs on the server and in the browser, so there is one code path and nothing to
   hand over: `window.PRELOADED_STATE`, its `<` escaping and the `delete` that followed it are
   all gone, and so is the store the old `client/entry.tsx` built separately.

**`app/root.tsx` exports `shouldRevalidate = () => false`, and that is load-bearing.** Without it
the root loader re-runs on every client-side navigation, which mints a second store's worth of
state — including a freshly generated lesson — and hands it to a `useState` initialiser that
will never look at it again. Nothing crashes; the state just silently stops matching the page.

The store that `hydrateStore` builds exists only to be serialised — two stores per document
request, and that is deliberate: `init` drives the store's own actions, so there is no way to
run it without one, and the second is a plain object copy away.

`PreloadedState` in `store/types.ts` is `StoreData` without `race.socket`. The socket is a live
socket.io client, only ever set in the browser, and typing it out of what the server hands over
is what keeps react-router's serialisation from trying to describe it.

Keep state JSON-round-trippable — no Sets, Maps, dates or class instances. It used to have to be
repaired on arrival: `convertListsToSets` rebuilt three `Immutable.Set` fields that JSON had
flattened to arrays.

`useSelector` is zustand's `useStoreWithEqualityFn` from **`zustand/traditional`**, for the
`shallow` equality function alone — the comment over it in `store/react.tsx` says why
`zustand/react`'s `useStore` will not do.

**What makes it safe is `createAppStore` seeding the state through the initializer rather than
setting it afterwards.** `useSyncExternalStore` is handed `getInitialState` as the *server*
snapshot, and that is frozen at the moment the store was built — so the preloaded state has to
already be in it by then, which is exactly what `root.tsx` does out of the root loader's data.
Get that wrong and every selector reads an empty store: the texts render a loader, and the
syllable mode's free page rendered `null.indexOf` and answered 500. The markup was otherwise
identical, so only a route-by-route check catches it. **Nothing may write to the store during a
render** — that is what retired the hand-rolled `useSyncExternalStoreWithSelector` this replaced.

Anonymous users persist state in one cookie (`utils/anonymousState.ts`); authenticated users
persist to postgres. `processAction(saveToClient, saveToServer)` in `store/slices/main.ts` is the
fork — use it for anything persisted.

**`constants/cookies.ts` is the only place either cookie's name or attributes are written down**,
because four call sites write them across both halves of the vite split — `hydrateStore.mts`
through express, `store/slices/fetch.ts` and `utils/anonymousState.ts` through js-cookie, and the
race socket reads one of them. A name that disagreed between two of them would be a cookie
silently shadowing itself, and an attribute that did would be the same. Both carry a year's
expiry, and that is not cosmetic: they were session cookies, so quitting the browser threw away
an anonymous visitor's settings and every learn level they had earned. `secure` is decided per
side — the real protocol in the browser, `req.secure` on the server — rather than from config,
so an http deployment can never be handed a cookie the browser refuses to store. That is also
why `app.mts` sets `trust proxy`: without it `req.secure` reports the hop, not the visitor.

The compression is not optional either. At level 22 the state is ~2.6 kB of JSON, and JSON is
nearly all punctuation, so `encodeURIComponent` inflates it to ~4.1 kB — past the ~4 kB a browser
will store. LZString brings it to ~1.3 kB. base64 would fit but only just.

**There is exactly one thing the two halves do not both do, and it is the statistic.**
`processAddStatistic` passes a no-op as its client half: a session goes to the server or nowhere.
The other side of that fork used to be `utils/tempLocalStorage.ts`, LZString into `localStorage`
with a `tt_ls` cookie beside it so the server could tell the browser had some — the cookie was
the flag, and `defaultsWhichCanBeOverwrittenByLS` was what got merged in its absence. All three
are gone with the collecting, and so is `FromLocalStorage` in `app/root.tsx`, which restored the
branch on mount. Anything an anonymous visitor keeps now fits in the cookie by construction.

**`processAction` and `requestJSON` both do nothing when `import.meta.env.SSR`, and that is
load-bearing.** `init()` runs during SSR and generates a lesson, which goes through
`processAction` — and for a signed-in visitor `user.email` is set by then, so a render used to
try to *persist* it. That only ever appeared to work because the client rewrote the relative url
to `http://localhost:5550` and the unauthenticated request 401'd. With the rewrite gone, node's
`fetch` rejected the relative url and the unhandled rejection took the process down. A render
must not write; those two guards are what says so.

## Directory map

```
app/            The app directory react-router is pointed at.
  root.tsx        The document: <html>, <Links/>, <Scripts/>, the root loader that builds
                  the store, and StoreContext around the whole tree.
  routes.ts       The url surface, flat. The only place a path is written down.
  routes/         One directory per url, named after it. A page is index.tsx with the
                  framework exports beside it; layout.tsx is the frame.
                  robots-txt.ts and practice/next.ts are resource routes — loader, no
                  component. A route's own parts stay nested under it in PascalCase.
  components/     Everything reused across routes. One directory per component holding
                  index.tsx, so a component is imported by its directory. Form/ is the
                  react-hook-form plumbing; TypingSurface/ (+ useTypingLoop.ts), Keypad/,
                  TypingText/, TypingActions/ and ModeHead/ are what the three modes share;
                  AuthPage/ is the screen the five pages outside the header are drawn on.
server/         index.mts (the node bootstrap) and app.mts (the express app, and the ssr
                build's entry). controllers/api/ (routers), queries/ (drizzle),
                schema.mts + authSchema.mts, auth.mts, migrations/, seed/ (the practice
                catalogue's contents), hydrateStore.mts, loadContext.mts. config.mts and
                database.mts are the two bootstraps.
store/          The zustand store: index.ts (factory), react.tsx (the react binding —
                StoreContext, useSelector, useActions + a hook per domain that has moved
                out), actions.ts (where those bags are kept), bootstrap.ts (init and
                clearAppData), slices/ (data, and the actions still in the store).
constants/      defaultState.ts, meta.ts (the page copy + the meta tag builder),
                learn.ts (the learn mode's thresholds and its progression rules),
                metrics.ts (what a finished run of typing is reported as — speed,
                accuracy, score — which Learn and Practice both read out, plus the
                accuracy on its own, which Race works out from a lane),
                texts.ts (the catalogue's vocabulary and length bounds),
                race.ts (the id length, the forty animals, the identity, the ranking
                and the two figures a lane reads out)
                + animals.json (their drawings, which only components/Animal reads),
                per-language keyboard/corpus data.
utils/          Shared helpers, all isomorphic. api.ts is the http client — request in,
                response out, and no store — and session.ts builds the row one finished run
                is written down as. Neither holds state, which is the point of both.
static/         SCSS sources, and fonts/ — the seven woff2 files the three faces are
                served from. Nothing else: the vendored fontawesome package went with
                the webfont it was.
public/         Copied to build/client/ verbatim: the favicon and the metronome sample. There
                is no images/ left in it — the racers' animals are drawings in
                constants/animals.json, rendered inline by components/Animal.
```

There is no `client/` any more: react-router's default `entry.client.tsx` does the hydrating,
and the css imports and store creation that used to sit beside it are in `app/root.tsx`. Adding a
custom client or server entry means `react-router reveal`, which writes the defaults out to be
edited — don't hand-write one.

`blocks/` is what `app/` replaced, and nothing of it is left: the route modules went to
`app/routes/` under their url's name, the reusable ones to `app/components/`, and
`static/styles/blocks/` to `static/styles/components/` with them. See
[Routes and types](#routes-and-types) for why the app directory may not be the repo root.

The `static/` ↔ `public/` split is the rule for every asset: if something is reached through
an `import` or a relative `url()` it belongs in `static/`; if it is fetched by a fixed
root-relative path (`/images/…`, `/media/…`) it belongs in `public/` and must never be
imported, because the bundler does not rewrite those paths.

## Conventions

### Reaching the store

**A component reaches the store itself.** `useSelector(selector)` for data and
`useActions()` for the actions, both from `store/react`. There is no `container.js`
anywhere and no `connect` to write one with — every component is imported as
`import Keypad from 'components/Keypad'`.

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

**A domain whose actions have left the store has a hook of its own instead** —
`useRaceActions()`, `usePracticeActions()` — and it answers with the same kind of bag under
the same promise. **`actionsFor` (`store/actions.ts`) is what keeps it**: one bag per (store,
factory) pair in a `WeakMap`, so the identity is stable for the store's whole life and a
request's actions are collected with the request's store. **A `useMemo` would not do**: react
may throw one away, and these go in dependency arrays. It sits in a module of its own rather
than in `store/react.tsx` because react is not its only caller — `store/bootstrap.ts` reaches
a mode's clear action and has to get the same bag. Every domain that moves out is one line
beside those two; `useActions()` keeps whatever has not moved yet.

**One class component is left, and it has no container.** `Track`, in `routes/race`, is imperative
in a way hooks would only disguise — a socket that carries the whole race state, and handlers
that must read it as it stands at the keystroke. The file therefore holds two components: the
class, and a small function component around it that does the store reading and renders it.
That is not `connect` under another name — it takes no `mapStateToProps`, it is written out in
full, and it is the file's default export, so callers still import the directory like everywhere
else. The flying-words game was the other one, for its own reasons (self-scheduling timers and a
mutable word list), and it is gone.

`connect` is gone, all 35 containers with it, and **there is no way to add one back**.

### Routing

**Routing** is react-router 8 in framework mode. `app/routes.ts` is the whole url surface and the
only place a path is written down; there is no `<Routes>` or `<Route>` element anywhere.

- **A route module is a component's `index.tsx` with framework exports beside it** — `loader`,
  `meta`, `headers`, `ErrorBoundary`, and `default` for the component.
  `import type { Route } from './+types/index'` types all of them.
- **`layout()` adds a component, not a path segment.** Every path in `app/routes.ts` is absolute,
  so a tabs component and the page it frames nest in the tree without the url nesting. The
  thirteen nested `<Routes>` blocks this replaced are what forced the two workarounds below,
  and both went with them.
- **A loader is how a route says a url makes no sense**, and nothing in the tree needs to say it
  any more. `routes/race/$raceId` threw `data(null, { status: 404 })` for an id that was not 16
  characters, which is what a v5 pattern param used to do, and re-exported
  `components/NotFound/boundary.tsx` as `ErrorBoundary` so the 404 was drawn in place. `Modes/Text/Text`
  did the same for a `:textId` that was not digits. **There is no dynamic segment left**: practice
  has no per-text url and a race has no url of its own, so `/race/anything` is caught by the
  catch-all below like any other typo.
- **`route('*')` renders `NotFound` in place with a real 404.** Its loader *returns*
  `data(null, { status: 404 })` rather than throwing — that url is a match, not an error. It is
  not a redirect for the same reason it never was: a 301 onto an error page tells a crawler the
  url permanently moved, and hides the mistyped address from the visitor.
- **A redirect is a loader too.** `/authorization`, `/options`, `/settings` and `/race` have no
  page of their own, so each is an `index.ts` in its section's directory that does nothing but
  `return redirect(…)` at the tab it opens on. They were `to*.ts` — `toSignIn`, `toKeyboard`,
  `toProfile`, `toQuickStart` — and the url now names them.
  `blocks/serverResponse.tsx`, which carried a 404 or a redirect back out to express through a
  react context because v7's `StaticRouter` had no `context` prop, is gone; so is
  `blocks/PrivateRoute`, whose job the `settings` layout's loader now does against the session
  rather than against the store.
- **A param still may not share a segment with static text**, and there is no longer a param
  anywhere to test it against. The rule is why `race-:raceId(.{16})` existed in v5 and why the
  id had to be read off `pathname` with a regex; a flat tree made that an ordinary `:raceId`,
  and then the id left the url altogether — see [Race mode](#race-mode).
- **No `withRouter`.** `useLocation` / `useNavigate` / `useParams` / `useSearchParams` only, so
  a component that reads the router is a function component. `history.push(x)` is `navigate(x)`
  and `history.replace(x)` is `navigate(x, { replace: true })`.
- **No `activeClassName`.** react-router's own `NavLink` takes a `className` function that is
  handed `{ isActive }`. `components/NavLink.tsx` is a different component that happens to share
  the name — it renders a `<span>` for the current section rather than an anchor — and it
  keeps `activeClassName` as its own prop. Don't swap one for the other; the markup differs.

**Forms are deliberately not `action`s.** Sign-in, sign-up, restore-access, the settings pages
and the text editor all stay on `react-hook-form` + `fetchJSON`. They are submits, not loads,
and routing them through a route `action` would take the client-side validation — `mode:
'onChange'`, a disabled submit driven by `formState.isValid` — away from the form that owns it.

### Buttons

**Every button in the app is `components/Button`, and there is no second way to draw one.**
`.button` in `static/styles/components/_button.scss` is what it wears, and nothing applies that
class by hand — a raw `<button className="button">` is the same box with none of what the
component carries, which is how the two came to differ in the first place. Two things about it
are decisions rather than plumbing:

- **`to` makes it a `<Link>`, and that is the whole discriminant.** A button that navigates is
  drawn exactly like one that acts — `/verify` and the sign-out page both offer their way on as
  a link — so it is one component with a union of props rather than a class an anchor borrows.
  The stylesheet undoes the underline and the inline `display` for that case.
- **`isLoader` takes the press away with it.** The spinner replaces the label and the button
  goes `disabled` in the same breath; they always meant the same thing and were passed
  separately, so three call sites showed a spinner over a control that could still be pressed
  again underneath it. A submit that also wants `disabled={!isValid}` still says so — the two
  are or'd.

The text button — `<button type="button" className="link">` — is deliberately **not** this
component and has no component of its own: it is a link that happens not to navigate, so it
takes `.link` from `_base.scss` like an `<a>` does.

**An icon button is `.icon-button`, a global class in
`static/styles/components/_icon-button.scss`, and it is a class rather than a component on
purpose** — everything a wrapper would carry is a drawing decision, which is the same argument
[Icons](#icons) makes about `icons.tsx`, and one of the five is not a `<button>` at all (the
header's gear is a `NavLink`). What the class owns is the box, the colour and the hover; the
drawing inside says its own size beside itself, as every other icon here does.

- **24px is the floor and it is not taste.** WCAG 2.5.8 asks for a 24×24 target, and the eye
  (20) and the message's close (22) were under it. They were also the webfont era: three of the
  five centred an svg with `line-height` + `text-align`, which is how a glyph is centred and is
  only approximate for a box that also carries `.lucide`'s `vertical-align` nudge.
- **`.icon-button_boxed` is the two in the header** — 36px and a `--tt-radius` fill on hover.
  They stand on the ground, so a box is what says they are a target at all; the other three sit
  in a card, a bar or a field, where a second box reads as a panel inside a panel. Those two
  were already the same rule written twice, each stylesheet's comment claiming to match the
  other.
- **`components/ContextualSettings`'s gear deliberately takes neither**, and its stylesheet says
  so. It is drawn at opacity 0.28 because it shares the screen with the line being read; a
  shared class whose job is to look like a control is the one thing it may not have.
- **The message's close overrides the colour and the hover**, because that bar is set in the
  inverse of the page — the ink `.icon-button` hovers to is the ground it stands on. It comes up
  to full strength instead. Its rule is written under `.content` rather than on its own, so what
  it overrides is decided by specificity: a module class and a global one are otherwise a tie
  broken by whichever stylesheet the bundler happens to emit last.

### Icons

**Icons are lucide, imported straight from `lucide-react` where they are drawn, and styled in
one rule.** There is no wrapper component and deliberately no `icons.tsx`: everything such a
file would carry is a drawing decision, and drawing decisions live in the stylesheet here.
`.lucide` in `_base.scss` — the class lucide puts on every icon itself — is the whole of it: a
hairline stroke (1.6, not lucide's 2), a size in `em`, and a baseline nudge. The comment above
that rule gives the reason for each.

A css presentation attribute loses to any rule, which is why four lines can override what the
component renders. Anything wanting a fixed size says so beside itself rather than at the call
site — 17px in the header's nav links and its gear, 18px in the theme toggle, all three because
those icons sit in a row of their own rather than in a line of text.

fontawesome is gone — the package, the `@font-face` and the class names. It was three families
in five formats, and every url a stylesheet names is a file the bundler emits, so the client
build carried 2.6 MB of webfonts to draw twelve icons. Lucide is tree-shaken: what ships is the
seventeen drawings and nothing else. Don't reintroduce an icon font.

### Styling and the design system

**Styling.** SCSS (`sass-embedded`), in two flavors distinguished by filename:
- `*.module.scss` → CSS modules. `import styles from './x.module.scss'`, then
  `className={styles.foo}`. Class names are `[name]__[local]___[hash:base64:5]`; the client
  and SSR builds hash identically, which is what makes hydration match — don't change
  `css.modules.generateScopedName` for one build only. No dynamic key into a module is left:
  the last was `styles[dataMessage.ending]` in the flying-words game, and `Race` had one per
  transport icon, which then set `backgroundImage` inline instead and now renders the drawing
  itself — see [Race mode](#race-mode). Keep it that way: a key built at runtime
  is a class name no grep finds.
- plain `*.scss` (and `static/styles/**`) → global. Use `className` for these, `classnames`
  when conditional. Both appear on one element in places — the header's user menu is
  `` `drop-down__button ${styles.button}` ``.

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
used to sit in the middle of that list live in `_base.scss`. `_fonts.scss` is the one entry
whose position in that list means nothing — `@font-face` declares a face rather than painting
anything — and it is second only so that `tokens` stays first.

**The three faces are ours, and `_fonts.scss` is generated: `npm run fonts` (`scripts/fonts.mts`)
writes it and the seven woff2 files under `static/fonts/`.** They came off Google's CDN behind
a `<link>` in `root.tsx` until they didn't, and what the move buys is one fewer
render-blocking request on an origin we do not control — it cost a preconnect, a css round
trip and only then the font, and it told that origin who was reading. Three things about the
result are decisions, and the script's header carries all three: **one file per family and
subset with a weight *range*** (Google serves a variable woff2 clipped to the weights asked
for and hands the same file back for each of them, so `400 600` replaces three blocks and
Inter's 500 is interpolated rather than fetched); **only the subsets something renders** —
latin and cyrillic, plus greek for Inter alone, because the delta on `/statistic` is the one
greek character in the tree and `unicode-range` makes an unfetched subset free at runtime but
not in the repository; and **Google's ranges verbatim**, since they are what makes that true.
This is 330 kB of text faces the app draws every word with, which is a different thing from
the 2.6 MB of icon webfonts that went with fontawesome — that rule is about icons and still
stands. A fourth face belongs in the script rather than beside it.

**`_tokens.scss` is the design system, and the only place a colour is written down.** It is
first in the manifest, and a literal hex anywhere else is a bug: it can only be right in one
of the two themes. There is exactly one exception and it is not a stylesheet —
`server/email-templates/theme.mts`, because an inbox resolves no custom property; see
[Server](#server). The roles come from `design/touchtotype.css` — `--tt-bg` · `--tt-surface`
· `--tt-ink` · `--tt-ahead` · `--tt-chrome` · `--tt-muted` · `--tt-gold` · `--tt-gold-text` ·
`--tt-gold-tint` · `--tt-silver` · `--tt-bronze` · `--tt-racer-1…4` · `--tt-error` · `--tt-ok` ·
`--tt-track` ·
`--tt-raise` · `--tt-rule` ·
`--tt-key` · `--tt-shadow`, plus the fonts, the radii, the column width and a six-step space
scale. One set of names, two sets of values: light on `:root`, dark under `[data-theme='dark']`.
Two of those are not flat colours: `--tt-shadow` is a whole `box-shadow` value (the modal, the
day picker, a drop-down), and `--tt-raise` is the selected capsule on a track. `--tt-ok` is the
one role that is ours rather than the design's — the hits/typos readout needs a green, and the
design only specifies the four states a *character* can be in.

**The type scale is the same rule for size.** Nine steps, `--tt-text-2xs` (11px) through
`--tt-text-4xl` (56px), declared in **rem from the 16px browser root** — so a visitor who has
set a larger default gets a larger interface, which a typing tutor of all things has no
business overriding. Every interface size comes from there; a literal `font-size: 22px` is as
much a bug as a literal hex.

**`--tt-space-1…6` is in rem for the same reason**, and was in px until it wasn't: the type
grew with the visitor's font setting while the gaps around it stood still. What decides the
unit is not taste but what the value serves. **Space between text is relative** — the six-step
scale, and a control's own padding, which is `em` rather than `rem` so that it follows the size
of the control instead of the document (one set of numbers then fits that control at any size).
**Everything serving the drawing stays px** — hairlines, radii, icon boxes, the keyboards. A
1px rule at a 20px root would be 1.25px, which on a fractional device ratio is a smudge rather
than a line.

The rule that actually matters is neither: **never give a box with text in it a fixed height.**
`padding` and `min-height`, so it grows — that is what survives a larger root font and a user
stylesheet overriding line-height (WCAG 1.4.12), whatever unit the padding is written in. The
keypad's `height: 50px` with a matching `line-height` is the one such box left, and it holds
only because its font is px too: put the key on a relative size without the height and the
labels leave the caps.

The typing line is the one exception and is deliberately px: it is measured against the words in
front of the visitor rather than against the chrome around them, and it is theirs to set rather
than the interface's — though there is no size control in `LineSettings` yet.
`typing-text.module.scss` carries the number and what the design mock's own value means, as
`calc(34px * var(--tt-line-scale))` — see the reading modes below for what multiplies it. The
three keyboards keep their px sizes for the same reason they keep their colours — they are
outside the system by decision.

**The line has three reading modes and they are one family tree.** `sans` is Inter, the face the
interface is already in; `serif` is Source Serif 4 and `mono` is Source Code Pro, which share a
designer and a skeleton, so the third mode is a different width rather than a fourth voice. Each
is a token beside the others (`--tt-font-line`, `--tt-font-line-serif`, `--tt-font-line-mono`),
and `[data-line-font='<mode>']` — on the line's **column**, not the document, since the
interface stays on Inter whatever the setting says — swaps `--tt-font-line` to one of them.
**`sans` deliberately has no rule of its own**: it is what the token already holds, which is also
what makes a stored value nobody recognises render as sans rather than unstyled.

Mono needs two corrections and both ride on that same rule, because both are consequences of the
face rather than of the mode:

- **`--tt-line-scale: 0.92`.** Mono sets wider per character, so at an equal nominal size the
  line reads noticeably larger than the other two. It is a factor rather than a size so that
  what it corrects is whatever the line is set at rather than the setting itself — the line
  reads `calc(34px * var(--tt-line-scale))`. It is not the `font-size: 0.92em` it reads as for a
  mechanical reason: the attribute is on the column, and an `em` in the line's own `font-size`
  resolves against its **parent** — the column, at the document's 16px — not against the line.
- **`--tt-line-space: 1ch`.** The whitespace mark *replaces* the space rather than sitting under
  it (see `nodes` in `components/TypingText`), so the box standing in for it carries a width —
  0.34em, about what the two proportional faces advance a space by. On a grid that is wrong in
  the one place it shows, and `1ch` is the advance of `0`, which in a monospace face is the
  advance of everything: it is right for any mono face rather than measured out of this one.

Nothing else needed touching, and the one thing worth checking was the caret: the smooth mode
measures the current character's own box (`offsetLeft`/`offsetWidth`) rather than assuming an
advance, so a fixed one makes it steadier and not redundant — the box is still the character's
and a line wrap still moves it. All four cursor shapes draw on that box too, which is why they
line up in a mode nobody drew them against.

Three rules the design turns on, and each of them is why a token exists rather than a colour:

- **Gold is a line and a text colour, never a large fill.** The caret, a progress fill, an
  active underline, a focused outline. A button filled with it would be the biggest patch of
  colour on the page, which is why `.button` is drawn in ink.
- **The typing surface sits on the ground.** No border, no panel, no card behind it — what
  sets it apart is the column it is in and the size it is set at.
- **What is coming is the ink; what has been typed is `--tt-muted`.** The eye reads ahead of the
  caret, so the half still to be typed is the half worth the contrast, and what is behind it is
  a record rather than something to read. It has been both ways round — the typed half was at
  20% opacity once, and the ink for a while after that. `--tt-muted` rather than `--tt-ahead`,
  which is the same colour in both themes but would now be the wrong name: what is behind the
  caret is not ahead of anything. One rule for all three modes, since they share
  `components/TypingText`.

The keyboard (`keypad.module.scss`) is **deliberately outside the system** — the finger colours are
the app's own and were kept as drawn, and so are its px sizes: it is a drawing of a physical
board rather than a piece of text, and has no business growing with a font setting. Its key
labels are pinned to a literal ink rather than inheriting one, since the caps do not change
with the theme and a `--tt-ink` label would go near-white on a light grey key. That is true of the
**`classic`** treatment only, which is what that keyboard now is: `user.keypad.design` picks
between it and the design's three, and those three are drawn in tokens and do follow the theme.

**The finger inks are the design's, and they are in `_tokens.scss` like every other colour** —
`--tt-fing-1…4` (a wash) with `--tt-fing-1…4-line` (the same hue at rule weight), and
`--tt-warm-1…4` / `--tt-cool-1…4` for the temperature treatment. They are `oklch` and **all at
one lightness on purpose**: no finger is allowed to shout, because gold is spoken for by the key
the line is waiting on. The temperature set is the one exception and varies by saturation rather
than hue — that is what makes the *hand* legible before the letter is read. Don't reach for a
literal here either; the two sets have a dark half.

Four treatments over one geometry, all in `keypad.module.scss` and all painting the same board:
`classic` (the 3D cap), `plain` (no key at all — the letter stands on its finger's rule),
`wash` (one hue per finger, mirrored across the hands) and `temperature` (left hand warm,
right hand cool). Two things they share and neither is optional: **a state outranks a finger**,
so every treatment repeats, after the colour a finger set, whichever state rules paint the same
property the finger did — `wrong` and `next` under `classic` and `plain`, all three under `wash`
and `temperature`, whose fingers set the background that `pressed` also sets. A background from
`[data-finger]` and one from `.wrong` are the same specificity, and without the repeat a
mistyped key stays green. **The finger stays a `data-` attribute rather than becoming a class**
for that reason as much as any: it is data the component already carries, and leaving it out of
the module keeps those selectors readable next to the states beside them. And **the labels are hidden rather than
dropped**, since a key with no text in it is a key of a different width and the whole board
would move when the setting changed.

**The theme is `user.theme`, a stored preference like the keyboard.** That is what lets
`app/root.tsx` put `data-theme` on `<html>` as it renders — no flash, and no blocking script in
the head. The write goes through `processSetUserSettings`, so it lands in `tt_anonymous_state` for an
anonymous visitor and in `user_settings.theme` for a signed-in one; `ThemeSync` in `app/root.tsx`
is the dom write that keeps the attribute right after a toggle, because `<html>` is above the
tree React re-renders. `components/Header/ThemeToggle` is the one control.

### Dates and forms

**Dates.** `date-fns` only — `moment` and `dayjs` were both removed. Note its format tokens
differ from the dayjs ones the code used to carry: `yyyy` and `dd`, not `YYYY` and `DD`.

**Forms.** `react-hook-form`, and the forms are the only function components with hooks in a
codebase that is otherwise classes — that split is deliberate, not drift. A form calls
`useAppForm(validate)` (`components/Form/useAppForm.ts`), wraps its markup in `FormProvider`, and
uses `components/Form/Field` for each input:

- `useAppForm` runs in `mode: 'onChange'`, because every submit button is disabled through
  `!formState.isValid` and that would otherwise stay stale until the first submit attempt.
- Validators in `utils/validation.ts` return a flat `{ field: message }` map and the forms
  compose them with object spread. `useAppForm` adapts that to a resolver; keep the shape.
- `components/Form/Field` translates react-hook-form's `field`/`fieldState`/`formState` into the
  `input`/`meta` pair `components/RenderField` still expects, so `RenderField` is untouched by the
  migration. It also carries `normalize`, the `(event, newValue)` `onChange` signature, and a
  local `active` flag, none of which react-hook-form has.
- Field errors from the API arrive as `{ field: message }` too; push them in with
  `components/Form/setServerErrors` (this replaced `SubmissionError`).
- **`RenderField` builds its `id` as `field-${name}`, so a field name is a document-wide id.**
  `/settings/account` had two `confirmNewPassword` fields — the change-password form and the
  delete-account modal in front of it — which is one `field-confirmNewPassword` in the document
  whenever that modal is open, and a label that reached the input behind it. The modal's is
  `password` now, which it always was: there is no new password in a delete confirmation. Two
  forms on one page may not share a field name.

### State and slices

**State is plain objects**, held immutably by convention: `state.user.keyboard`, and an
action returns a new object rather than touching the one it was handed. A selector reads
the branch straight — the `.toJS()` that used to sit at every container boundary is gone,
and with it the re-render on every action it caused, since an untouched branch now keeps its
reference and `useSelector`'s shallow compare can see that.

The store was Immutable.js until it wasn't, and three things it did for free now have to be
done on purpose:

- **Deep merges go through `mergeState`** (`utils/index.ts`), which replaced `mergeDeep`.
  An array in the source *replaces* the one it lands on — the learn mode's `letters` arrives
  whole, from the server or from `tt_anonymous_state`, and both other readings corrupt it: lodash merges
  arrays index-wise, immutable concatenated them. A branch the source doesn't mention keeps its
  reference, which is what makes the shallow compare above work.
- **Nothing may mutate.** `initialState` is `_.cloneDeep(defaults.<slice>)` so live state
  never aliases `constants/defaultState`, and `mergeState` rebuilds every object it copies
  from. `setData` used to mutate the `/user` response in place, back when it answered a mongoose
  document with the modes nested a level shallower than the store keeps them; it destructures and
  delegates now, and the rule stands on its own.
- **State must survive being serialised into the page**, because that is the whole of
  hydration. No Sets, Maps or class instances. `pressedKeys`, `pressedWrongKeys` and
  the syllable mode's chosen letter set were `Immutable.Set` and are plain arrays kept unique
  through `_.union` / `_.difference` / `_.without`. (React-router's own serialisation is
  richer than JSON and would carry a `Date` — the store still holds none, and the two
  timestamps a statistic row has stay in the loader's data rather than in the store.)

The one thing already in the store that breaks that last rule is `race.socket`, a live
Socket.IO client — it is only ever set in the browser, so it never reaches `renderToString`.

**Only what touches state belongs in a slice, and the store is being walked back towards
that.** An action name is global across all six slices (below), so every function that becomes
one costs a name nothing else may take — and most of what does not touch state does not need
one. Three things have moved out so far and each names the shape: the http client is
`utils/api.ts` (request in, response out), the row a finished run is filed as is
`utils/session.ts`, and what the level and the scores spell is `lessonFor` in
`store/slices/modes/learn.ts` — a plain exported function beside the factory rather than an
action, since it reads state and writes none. `store/index.test.ts` calls that one directly,
which is the test the change is for: a derivation should not need a store to be exercised.
The rule for a new one: if it neither patches a slice nor decides *when* something is
persisted, it is a module, not an action.

**Slice modules** (`store/slices/*.ts`) each default-export a factory taking
`{ patch, reset, get, store }` and returning **its data under its own slice key plus whatever
actions still live in the store, flat beside it**. `patch` merges into that slice and takes
either an object or a function of the current slice; `reset` replaces it; `get` reaches the
whole store. `store` is zustand's own third argument to the initializer, passed through for
the one thing the other three cannot express — reaching `store/bootstrap.ts`, or a domain
whose actions have moved out.

**`patch` and `reset` are one definition, `sliceWriter` in `store/actions.ts`**, and both
sides of the store build theirs from it: `composeSlices` for a slice still inside, and each
domain that has moved out for itself. It was written out per module for a while and that was
four copies of the same six lines — worse, it was four places where writing to a slice could
come to mean four slightly different things. `SliceWriter` in `store/types.ts` is the type
they share, and `SliceApi` extends it.

**`store/bootstrap.ts` is what the application does to itself, and no slice owns it.**
`init` and `clearAppData` were actions — in `main` and `fetch` respectively — and neither
belonged there: booting the app is not `main`'s, and wiping everything a visitor holds is not
`fetch`'s. What made them worth moving is the *direction* they pointed. A slice reaching
sideways into five others through `get()` is the one shape the store cannot express as a
dependency, so nothing could say that `learn` sits above `main` rather than beside it. Here
the reaching is the module's whole job, and it is the only place allowed to do it. Both take
the state getter rather than the store, because a slice action has one and two callers are
inside the store — a 401 and a sign-out. A component reaches them through `useAppActions()`.

**`store/types.ts` holds the shared shape, and each slice declares its own actions.**
`<Slice>Actions` lives beside the implementation it describes — `UserActions` in
`store/slices/user.ts`, `RaceActions` in the race module — and `types.ts` imports the five that
are still in the store and adds them up as `StoreActions`. **The arrow points that way on
purpose**: a slice can then be read on its own, and a domain moving its actions out is one line
to drop from that sum rather than a block to relocate. The cycle it makes is type-only and so
erased outright — nothing in `types.ts` imports a value. What stays in `types.ts` is what more
than one slice needs: `MainState`, `SessionStatistic`, `UserResponse`, `SessionRun`,
`DeepPartial`, and the plumbing (`SliceApi`, `Slice`, `StoreData`, `Store`, `AppStore`).
A factory is typed `(api: SliceApi<'user'>) => Slice<'user', UserActions>`, so `get()` sees
every action still in the store while no slice imports another for a value. The composition in `store/index.ts` is the one loose
spot and deliberately so: it walks a map of factories with different slice types, so it casts
once, at that boundary, where nothing but the wiring can be wrong.

Actions being flat is what lets any of them call any other — `get().fetchJSON(...)`,
`get().setUserState(...)` — with no slice importing another and no circular imports. It also
means **an action still in the store has to have a name no other slice uses**, since a later
one would silently overwrite an earlier one's — `store/index.ts` throws on the collision
rather than letting a name be quietly shadowed. That guard is what the three domains below
stopped paying for: while the modes were slices, two of them wanted `updateCharToType` and
could not both have it, so they were `updatePracticeCharToType` and `updateLearnCharToType`.
Each is `updateCharToType` again now, in its own module, and neither can see the other's.
Only the data keys are serialized; `serialize(store)` in `store/index.ts` picks them by name.

**No mode has actions in the store any more** — `race`, `practice` and `learn` all keep data
there and nothing else: the factory returns the data alone, and `create<Domain>Actions(store)`
beside it is what changes it. `StoreActions` is `main`, `user` and `fetch`, which is the core
the modes are written against. Two things follow — the names are the module's rather than
global, and `get()` cannot reach them, so anything wanting one has to import it and say so.
`StoreActions` no longer includes either, which is what makes both true in the types rather
than by agreement.

**A mode may reach the core and the core may not reach a mode**, and nothing points the wrong
way any more. A mode calls `typeChar`, `addTouch`, `processAddStatistic`, `processAction` and
`fetchJSON` through `store.getState()`, while nothing in `main`, `user` or `fetch` knows a
mode module exists. **Five things used to point up and each was moved rather than tolerated**:
`init`, `clearAppData`, `setData` and `getData` are `store/bootstrap.ts`'s — they are fan-outs
across every domain, which is that module's whole job — and `discountAwayTime` was split so
that a run clock belongs to whichever mode is running it, see [Typing loop](#typing-loop).
Inside a domain the actions are plain consts and call each other directly, where in a slice a
sibling had to be fetched back out of `get()`.

That leaves the import graph as the statement: `bootstrap` → every domain; a mode → the core;
the core → nothing. The one thing to be careful of when adding an action is which of those
three it is, and `store.getState()` no longer answering with a mode's actions is what makes
guessing wrong a compile error rather than a habit.

Every domain has a way to clear itself: `clear<Slice>State` for the three still in the store,
and `clearState` for each of the three that have moved out. `set<Slice>State` is not
universal: `main` never had one (it is absent from `defaultState`, and nothing merges into it
from outside), and `practice` lost its when the texts stopped being the visitor's —
`/api/user` no longer carries a `practice` branch, so nothing merges into that slice from
outside either. `learn` has none for the same reason and a `setProgress` instead, which takes
the level and the letter scores whole:
they arrive whole, from the server or the cookie, and a deep merge over an array of letters is
exactly the corruption `mergeState`'s array rule exists to prevent.
Anything throttled (`_.throttle` around a save) is built **inside** the factory, so it is per
store rather than per module: at module level one signed-in visitor's save would swallow the
next visitor's, since the server creates a store per request.

Store shape: `main`, `user`, `fetch`, `practice`, `learn`, `race` — form state is not in the
store at all since `redux-form` went. All six hold data; five of them still hold actions.

### ESLint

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
explaining why: the live speed readout in `components/TypingActions/Statistic` and the ref-backed email
in `Authorization/SignIn`.

`npm run lint` is `eslint .` and covers the whole repo — `constants/`, `vite.config.mjs`,
`app/routes.ts` and `server/config/` included, which the old `--ext .jsx --ext .js utils redux
blocks client server` invocation missed. Ignores (`build/`,
`.react-router/`, `task.js`, `design/`) are in the config; `.eslintignore` is not read by flat
config and is gone. **Keeping `build/` in that list matters** — the bundled output is one
enormous line and every stylistic rule fires on it, thousands of errors deep. `design/` is
there for the same reason and is easy to miss, because it is gitignored: it is reference
material rather than source, and the mock's generated runtime alone is 850 errors deep — enough
to fail `npm run build`, which runs the lint.

`npm run build` runs `npm run lint`, `npm run typecheck` and `npm test`, stopping on any, so a
broken build never reaches Heroku. `npm start` does **not** run them — do it yourself while
working.

### TypeScript

**The tree is TypeScript, `strict` and `checkJs` both on.** Three extensions are in play and
each one is load-bearing:

| extension | where | why not plain `.ts` |
|---|---|---|
| `.ts` / `.tsx` | `app/` `constants/` `store/` `utils/`, and `react-router.config.ts` at the root | — |
| `.mts` | every file in `server/**`, plus `vitest.config.mts` | node runs `server/index.mts` itself, stripping the types, and the rest of `server/**` keeps the extension so nothing at the filename lies about which half of the tree a file is in — even though most of it goes through vite now, as the ssr build's graph |
| `.cjs` | `server/config/default.cjs`, `server/config/production.cjs` | the only CommonJS left. The `config` package resolves these two by name and `require`s them, so they cannot be ESM. `allowJs` exists for them and for nothing else |

`constants/languages/types.ts` holds the domain vocabulary below as real types — `Key`,
`Finger`, `Hand`, `Row`, `KeyType` — and the keyboard data files end in `satisfies Key[]`,
so those types are checked against the data rather than asserted over it.

- **`typescript` is pinned below 7 on purpose.** 7.0 is the native port and `typescript-eslint`
  does not accept it yet (`>=4.8.4 <6.1.0`), so taking it would mean no lint at all on the
  typed files — a bad trade for a codebase that has barely any.
- `types/styles.d.ts` is what makes `import styles from './x.module.scss'` typecheck, as
  `Record<string, string>`; nothing narrower is knowable, since the keys come from sass.
  `types/vite.d.ts` is one triple-slash reference to `vite/client`, which is what types
  `import.meta.env`. It cannot go in `compilerOptions.types` instead: that field is a
  whitelist, and naming one entry would drop the eight `@types/*` packages.
  `types/globals.d.ts` declared `BROWSER` and `window.PRELOADED_STATE` and is gone with both.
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
`undefined` ahead of the constructor body — which is exactly what `_.defaults` skips, so the
option would be dropped and the field stay empty. Fields the constructor genuinely assigns are
declared normally.

**`_.defaults` walks the prototype too, and that is a trap worth knowing about**: an option whose
name matches a *method* is not undefined either, so it is dropped in silence. `RacerOptions` used
to carry a `type` that `Racer.type()` swallowed this way; it was harmless only for as long as
nothing read it, and the moment a saved result needed to know whether a racer had an account the
field had to be renamed `participantType`. Don't name an option after a method.

### Destructuring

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

**A keystroke is only typing while the surface has focus, and there are no exceptions.**
`components/TypingSurface` is the box that rule lives in: it takes `onType`, `enabled`, a
`label` and a `className`, calls `useTypingLoop` for the props its `<div>` wears, and
draws the veil — *Click or press Enter to activate…* — over whatever it contains while it does
not hold focus. `components/TypingText` (Learn, Practice, Race) is the only box wearing it now; the
flying-words game's play area was the other, and was why it is a component rather than markup
inside the line. It stays one — the split is the focus rule's own, not the game's.

`useTypingLoop(onType, { enabled, label })` (`components/useTypingLoop.ts`) is that
component's insides and is called nowhere else. It returns `surfaceProps` — `ref`, `tabIndex`,
`role="application"` (every key belongs to the drill, which is what that role asks a screen
reader to assume), `onKeyDown`, `onFocus`, `onBlur` — and `veiled`. **Nothing is attached to the
dom**: the keystrokes arrive as React props on the element, which is what lets a class component
wear the surface as readily as a function one. It also says so on every keystroke — the clock is
started by `setStartTypingTime`, which keeps the first one and ignores the rest — and zeroes the
session statistic when the mode unmounts, so a finished session's hits and typos don't follow the
visitor into the next one.

**The once-ness is the store's and may not move back into the loop.** It was a ref here, which
gave it the lifetime of a *mount* — and a mount outlives a run: practice zeroes the statistic on
every new passage, so from the second one on there was no clock to start, `sessionFrom` answered
`null` for a run with no `start`, and `processAddStatistic` wrote it nowhere. Only the first
passage of a visit was ever recorded, silently. `main.sessionStatistic.start` being both the
clock and the thing that decides whether a run exists is why the latch belongs beside it.

- **`onType` is what makes a box a surface.** Without one it is a drawing of one — the preview
  on `/options/text` — and it carries no `tabIndex`, no role and no listeners.
- **`enabled` is whether it takes keystrokes yet**, and it stays focusable either way, so a
  countdown ending never moves the tab order under the visitor. Race is enabled between the
  countdown and its own finish, Learn and Practice always.
- **Every mode draws the veil, Race included, and there is no way to turn it off.** There was
  one — a `veil` prop, and Race was its only caller — on the grounds that the lanes above the
  line are still running and a panel over the text hides the race the visitor looked back at.
  What it actually hid was a line that had quietly stopped taking keystrokes, which is the one
  thing a racer needs told: the focus can be anywhere and nothing is being typed. Late news
  beats none, so the opt-out is gone from `TypingSurface` and from `TypingText` with it.
  Recovering is unchanged and belongs to the loop rather than to the veil — a click, or Enter.
- **`'chrome'` is not only unveiled, it is typable, and it has to be both.** No veil while the
  focus is in the line's own settings panel is a promise that the line is still listening, and
  it was not: a click on the gear left the text looking active with nothing landing on it. So a
  character pressed in that panel types and brings the focus back with it — one keystroke
  through the document listener, and everything after it lands on the surface as usual, spaces
  included. **Enter and Space are left out**: they are how a keyboard reaches the buttons in
  that panel, and a key cannot belong to both. The keyboard's panel is a column away and is
  veiled rather than typable, which is the same rule read the other way round.
- **Being typable takes the focus**, whether that is the countdown or a lesson simply
  being on screen — opening one is the whole of asking to type. It is `focus({ preventScroll:
  true })`, which is what the objection to focusing on load was actually about: without it the
  browser drags the surface to the top of the window as the page settles.
- **`document` carries the two ways back that the surface itself cannot hear**, and nothing
  else. The Enter that focuses an idle surface back ignores Enter pressed on a control that
  answers to it (`a`, `button`, a field, `.drop-down`), and cannot leak into the lesson, since
  the surface has no focus at the moment it fires. The other is a character pressed while the
  focus is in the line's own settings — see the bullet below.
- **The veil is not in the server markup, and the loop's focus state is four-valued to keep it
  out.** `null` is a surface the focus has never been in — which is what every render is looking
  at, server or first client. `'chrome'` is the focus sitting in the gear or its panel, which
  `ContextualSettings` marks with `data-typing-chrome` and the loop reads off `relatedTarget`:
  those are the settings of the very line being typed, so reaching for them is not giving up on
  it. Only `'out'` draws the veil. **The mark is opt-in — `typingChrome`, passed by
  `TypingText` and by nothing else** — because that argument only runs for the line's own panel:
  the keyboard's gear is a column away and takes the keystrokes with it exactly as leaving for
  anything else does, so it has to draw the veil. While every panel carried the mark, opening
  the keyboard's settings stopped the lesson answering with nothing on screen saying so. It
  used to be a plain boolean, so *Click or press Enter to activate…* was in the html of every
  page load and appeared again the moment the settings were opened.
- The loop holds the element's only ref. It used to be an option, for a caller that had to
  measure the box — the flying-words game placed its words against it — and went with that mode.

**Time the surface was not listening is discounted from every clock, and the mechanism is a
shift rather than a pause.** `sessionStatistic.start`, its `lastAt` and the run's own
`startedAt` are all pushed forward by what the focus was away for, so `end - start`,
`now - lastAt` and `now - startedAt` all stay the plain subtraction they already were and there
is no paused state to get stuck in. The loop is the only thing that measures it, off the blur
that takes the focus out — and **`'chrome'` is deliberately not away**, since a character
pressed in the line's own settings types.

**Two clocks are moved and each is moved by its owner.** `discountAwayTime(ms)` is the core's
half and touches the session's clock alone; Learn and Practice each own a
`discountAway`, and each calls the core's on its way to moving its own run. `useTypingLoop` takes
that handler as **`onAway`** and `TypingText` threads it down — **the default is
`discountAwayTime` alone**, which is exactly right for a surface with no run clock of its own.
Race is the surface that wants the default: its clock is `Race.startedAt` on the server, which
is what stops a racer winning by minimising the window.

It was one action doing both, reaching from `main` into every mode by name — which is the one
shape the store cannot express as a dependency, and the last thing keeping the modes from being
read as sitting *above* the core rather than beside it. Nothing about the arithmetic changed
when it was split.

Focus is the exact half of the question and not the whole of it: **a visitor who walks off
without touching the window blurs nothing.** What catches them is `MAX_PRESS_MS` in
`store/slices/main.ts` — the five seconds past which a single keystroke stops being charged,
because a gap longer than that is somebody who has stopped typing. Without it the whole of a
pause lands on the one character they stopped at, is summed with every past session, and holds
the top of *Slowest to reach* on `/statistic` for good.

**The excess comes off the run and the session as well**, and it travels as a *return value*:
`addTouch` measures the whole gap, charges the character the capped part, takes the rest off the
session's clock itself and **answers with how much that was** — 0 for an ordinary keystroke. The
mode adds it to its own `run.startedAt` in the same patch that counts the keystroke. Only
`addTouch` can see a pause nobody blurred through, and only the mode may move its own run, so
the number is what crosses between them. One sentence then covers both halves — time nobody was
typing is not charged, whether the browser saw the focus leave or only saw the pause.

**A run that begins on the very keystroke being charged has no pause behind it**, which is why
both modes branch on `startedAt === null` rather than writing `(startedAt ?? Date.now()) +
discounted` — that would start the clock in the future and read as negative elapsed time. The
branch replaced a subtler trap: the discount used to be applied from inside `addTouch`, and both
modes then patched `startedAt` out of a copy taken before the call, silently undoing it.

One consequence is worth stating out loud: **`/statistic`'s duration chart now measures how long
somebody kept typing rather than how long the page was open**, since `start` is what moves. That
suits *Durability of sessions*, which is what it is titled, better than the wall clock did. A bar
is one run either way — a lesson or a passage — which is the other half of what makes them
comparable.

**The loop reads `keydown` and `e.key`, and neither is negotiable.** It was `keypress` with
`e.which`, both deprecated, and both of which report a code point rather than the character the
visitor's layout produced — a dead key, an IME and every non-latin layout have no honest answer
for it. `e.key` is the character, `'Enter'` is turned into `'\n'` (a line break inside a text is
stored that way, which is what `normalizeString` used to do), and a key that is not a character
is what is left out: Shift, Tab, the arrows, and for now Backspace and Escape, which nothing has
asked for yet. A shortcut is not typing either — `meta`, or `ctrl` without `alt`, since AltGr
arrives as ctrl+alt on windows and does type.

This was `Modes/ContentArea`, a base class each mode's typing area extended. Retiring it
is what let those modes become function components.

All three modes are now the `index.tsx` of the route that answers them — `routes/home` for learn,
`routes/practice`, and `routes/race` — which is the whole of that mode, asking for a race
included. The mode's own file *is* the typing area. Whatever sits beside one
may not be called `Index`: such a directory sits beside its parent's own `index.tsx`, Windows
resolves `./Index` to that file instead, and the mode then imports itself and answers 500.
Nothing catches it but a request, since both Vite builds succeed.

`typeChar` (in `store/slices/main.ts`) is the keypad primitive and nothing more: it
resolves the character to key ids, calls `pressKeys` (plus `pressWrongKeys` when its
second `wrong` argument is true) and unpresses both after 100 ms.

**What a keystroke means is the mode's own decision.** Each mode hands its own `onType` to the
surface — `useLearnActions().typeCharacter`, `usePracticeActions().typeCharacter`, or a handler
of its own in Race, which compares the character against the race's text itself. That action
decides hit or miss, advances the lesson or the text, tallies through `addTouch`, and calls
`typeChar(char, !hit)` for the keypad.

There is no stored "current mode" to read this off. `user.mode` held one — written only by the
Start buttons, never updated on navigation — and it is gone, column and all: the only thing that
ever read it was a highlight on the home page's nav, and the url already says where you are. A
`switch` on it also sat commented out inside `typeChar` from 2019-12-27 (`bb3a16b`) until the
loop was rewired. `typing_sessions.mode` is a different thing and stays: see below.

**`addTouch(expected, actual)` takes both characters**, and the order matters. `expected` is
what the lesson asked for and is what a typo is charged to; `actual` is what arrived and is only
half of a confusion pair. It used to take `(hit, character)` and be handed the character that was
*pressed*, so a miss left the key nobody can type looking clean and blamed whichever neighbour
turned up instead.

**A session is written when a run ends, and only then.** Each mode says which mode it is:
`processAddStatistic({ mode, textId })`. Practice writes at the last character of its text and
Learn at the end of each lesson, and **both zero the statistic immediately after**, so a row is
one run in either mode — which is what makes a lesson and a passage comparable, the thing the
hundred-character bound exists for.

Learn used to be left un-zeroed, on the grounds that a sitting was one session the upsert on
`(user_id, started_at)` kept bringing up to date. That held only while `start` stood still, and
it does not: `discountAwayTime` pushes it forward past any pause over five seconds, and a pause
between two lessons is exactly one. The key moved with it, so the second lesson **inserted a
second row** — carrying the whole sitting's presses over again, since nothing had been zeroed —
and `/statistic` counted the early keystrokes once per pause. The two features were each right
alone. **Anything keyed on `sessionStatistic.start` has to reckon with it moving.**

Race writes **from the
client like the other two**, and not from `Race.end()`, which could not: the server sees only the
characters that were right, since the client filters a typo out before it emits, so it cannot
answer for accuracy. It writes at whichever comes first of this racer's own last character and the
flag. **A run spans its own keystrokes** — `sessionFrom` ends it at `sessionStatistic.lastAt`
rather than at the moment it is filed — because a racer who finished and then watched the field
come in for half a minute did not spend that half minute typing, and neither did one who stopped
dead and had the race called on them thirty seconds later. Race is the only mode this can happen
to: Learn and Practice file a run on its last keystroke, where the deadline the first finisher
arms files one for everybody still going, typing or not. **The two discounts cannot reach that
time** — `MAX_PRESS_MS` waits for the next keystroke and the focus rule for the focus coming
back, and a racer who stopped dead does neither — so it went into the row whole, and on a
hundred-odd characters that nearly halved the speed the row was worth. `RaceOptions.textId`
is what carries the row down, through `RacerData`.
This replaced a write on every keystroke past the tenth second of a session, throttled to one request
every two seconds — and the throttle went with it, because with one write per run it would
*drop* the second of two runs finishing close together rather than smooth anything.

**Written only for a signed-in visitor**, unlike every other persisted thing. `/statistic` is
behind an account, so a session an anonymous visitor types is counted for the live readout and
then dropped — keeping a copy in their browser would be collecting typing nobody is ever shown.
`user.statistic`, `addStatistic` and the localStorage behind them are gone.

## Modes

Listed in `app/routes.ts` like everything else — `blocks/Modes/index.tsx`, which used to route them
through a nested `<Routes>`, is gone. Nothing stores which mode is active; the url is it.

**There were four modes and there are three.** The *flying words* game at `/game` — words
crossing a play area under a timer, levels and a Game over — is deleted outright, and with it
`routes/game/`, `copy.game`, the `centred` prop on `TypingText` and the `ref` option on
`useTypingLoop`, both of which only it used. The header's Race link had been pointing at that
game all along, under a label belonging to a mode that already existed; there is one Race now
and it is the socket.io one. Sessions already written under `mode: 'game'` are renamed by
migration `0007` — see [Domain vocabulary](#domain-vocabulary) for why the value is renamed
rather than left.

**Race is a layout over one page and one url.** `routes/race/layout.tsx` opens the `/races`
connection, puts it in the store, asks whether the visitor is already racing and holds a `Loader`
until that resolves — `undefined` is "not asked yet" and `null` is "no race", and the page below
needs to tell them apart because one of them means ask for one.

**The connection lives exactly as long as that layout, and closing it is load-bearing.** It used
to be kept in the store and reused across mounts, which meant a visitor who walked off to
`/practice` mid-lobby was still a racer as far as the server knew: the room started without them
and the whole field waited out `FINISH_GRACE` for somebody who had left. `disconnect` on unmount
is what makes `dropRacer` fire, and `clearState` beside it is what puts `active` back to
`undefined` so the next mount asks again.

**`/race` is then the whole mode**: asking, waiting, racing and reading the result are states of
one page rather than pages of their own. Opening the url is the ask — there is no **Start**
button, which was the second press of one intention, since choosing Race is the whole of asking
for a race. The paragraph beside that button went too: it explained the mode to somebody who had
already opted into it, and /help says it at length. The url was a redirect to `/race/quick-start`
before either of those, when the section behaved like a menu.

The one answer that is not a race — no texts in a language, or a race the visitor is somehow
already in — draws the mode's name, the server's own wording and a **Try again** button. That is
the only button in the section before the flag: with the asking done on arrival, a refused
visitor would otherwise be left on a page that has stopped and offers nothing. The ask is guarded
by a ref rather than by an empty dependency array, because `useQuickStart`'s `start` is a new
function every render.

**No mode has tabs now.** Learn and Practice never did — the server picks the text in one and the
progress picks the letters in the other, so in neither is there anything left to configure — and
race's submenu went when `/race/laps` came off the menu: what was left was one tab, which is a
submenu saying nothing. `routes/race/tabs.tsx` is deleted with it, and laps is reachable by url
alone for now. It is still a real page and still the only reader of `race_results`; what it needs
before it earns a link back is a figure a lap can be compared by — see [Race
mode](#race-mode).

- **`/`** — the learn mode: the alphabet a letter at a time, drilled where the visitor is
  weakest. **It is the home page**, and lives at `app/routes/home/` because a directory under
  `routes/` is named after the url it answers rather than after what it draws. What `/` used to
  be was a grid of four tiles pointing at the four sections — a page whose whole content was a
  menu the header already carries, standing between a visitor and the thing they came to do.
  `/learn` is an `index.ts` redirect now, kept because it is the url a visitor would guess, and
  `components/sections.tsx` points Learn at `/`. That is also why `components/NavLink`
  matches on a segment boundary: `^/` alone is true of every url, so every page drew Learn as
  the section you were already in.
  The mode was `/syllable` before that, with two sub-modes (*fingers*, walking finger groups by
  a `setSize` slider, and *free*, a hand-picked letter set) and lessons spelled out of the
  scraped syllable corpus — nonsense that read like a language rather than words of one. Both
  tabs, every option and `utils/generateLesson.ts` are gone. See [Learn mode](#learn-mode).
- **`/practice`** — real passages from a catalogue the app ships, one after another. It was
  `/text`: the visitor's own texts, with CRUD and a per-text caret position saved to the server
  on every keystroke. None of that is left. The rows in `texts` belong to nobody, cannot be
  browsed, added to or chosen from, and **the catalogue never reaches the client** — the server
  knows what has been typed and answers with one row. See [Practice mode](#practice-mode).
- **`/race`** — multiplayer, Socket.IO: the same text against other people in real time, and
  or alone against the clock when nobody else is here. See [Race mode](#race-mode) —
  what is left of it is the in-memory store. It is the third section the header offers, which it
  did not use to be — the label sat on the flying-words game while this url went unlinked.

Shared UI, all under `app/components/`: `Keypad` (on-screen keyboard highlighting
pressed/wrong/next keys, in one of four treatments, with its own settings gear),
`ContextualSettings` (that gear and the panel it opens), `LineSettings` / `KeypadSettings`
(the two groups it and the options pages share), `Segmented` and `Setting` (+ `Setting/Grid`)
(what a group is built out of), `TypingActions` (the readout, and a metronome that renders
nothing and only keeps the beat — its two controls are a settings row now, and
whatever reads out on the left — its `statistic` prop, defaulting to the live hits/speed/typos
trio, which is Race's), `Metrics` (the stat block Learn and Practice pass instead: a label over
a figure per tile with the change against the run before it, and the tiles are the caller's,
since what a run is worth is the mode's own business), `ModeHead` (the mode's name at the top of its column, with the tagline rule below, plus an
`aside` slot on the right of that row — Race is what it is for and its only caller),
`TypingText` (the line itself), `TypingSurface` (the focusable box it is drawn in — see
[Typing loop](#typing-loop)), `Animal` (one of the forty racer drawings, by name — the one
component that turns data into elements, and the Race mode is its only caller) and `Slider` (a Radix Slider behind an
rc-slider-shaped API — `min`/`max`/`step`/`defaultValue`/`onChange`/`vertical`, plus a
boolean `marks` that labels every step, since Radix has no marks of its own). A vertical
slider gets no height from `static/styles/components/_slider.scss`; the consumer must set one.

Other routes: `/authorization`, `/verify`, `/options`, `/statistic`, `/help`, `/privacy`,
`/settings` (behind its layout's session loader), `/404`, and `/robots.txt`. There is no home
page besides the learn mode — `constants/meta.ts` keeps a `copy.home` and no `copy.learn`,
because the title `/` carries is the site's own even when the page under it is a lesson.

**`/help` is where every rule a mode does not state on screen is written out**, which is what
lets a typing screen stay empty: `ModeHead` carries the only link to it and builds the target as
`/help#<name lowercased>`, so `app/routes/help/`'s section ids (`learn` · `practice` · `race`,
plus `modes` · `basics` · `numbers` · `settings` · `stats` · `account`) are a contract with the
mode names rather than decoration. Rename a mode on one side only and the link still resolves —
it just lands at the top of the page. `routes/help/Contents` lists the same ids and is the
page's rail; a section added to one and not the other is invisible in it. It is also the one
page written to be *read*: friendly rather than
terse, and every number in it (five letters at level one, 22 levels, mastery at 80, 100–200
characters a passage, 90% accuracy worth ~three quarters of the score) is the number
`constants/learn.ts`,
`constants/texts.ts` and `constants/metrics.ts` actually use, so a threshold changed there is a
sentence to change here. `#numbers` is the one section that is neither a mode nor a page — it is
where speed, accuracy, the score and practice's passage count are explained once for the two
modes that read them out, and where the reason practice has no score is written down.

**`/privacy` is the second page written to be read, and it is a reading of the schema.** What an
account carries is `server/schema.mts` and `server/authSchema.mts` said out loud, the three
cookies are `constants/cookies.ts`, and what a racer's screen shows of you is what `RacerView`
actually carries — so **a column that holds something about a person is a paragraph on that
page**, and adding one without touching it is how the page comes to be untrue. It is in the app's
own voice rather than a lawyer's for the same reason `/help` is, and it absorbs the one thing a
terms page would have said (an account used to attack the site gets closed) rather than being
two pages. The footer is the only link to it. **There is no *Terms* and no cookie banner, and
both are decisions**: all three cookies are what makes the app work, and consent is for the ones
that are not.

That is also what `.prose` in `static/styles/components/_prose.scss` is for — the measure, the
heading sizes and the hairline over each section, shared by the two pages. It lived inside
`routes/help/help.module.scss` while there was only one of them; what is left in that module is
the two-column layout and the mode blocks, which are that page's own.

**`/options` has two tabs, one per thing there is to set.** `/options/keypad` is the keyboard —
the layout (`keyboard`) and how much the drawing of it gives away (`design` · `labels` ·
`fingerColours` · `nextKey` · `sound`); `/options/text` is the line (`font` · `weight` ·
`whitespace` + `whitespaceMark` · `caret` · `caretMovement`) **and the metronome**, which is
not about how the line looks but is the other thing set while typing, and had no other home
once its button left the bar. Both apply as they are pressed — they are settings, not a form, so there is
nothing to submit and `components/Segmented` is a group of buttons rather than a field. Each
page ends in the real component reading the real store, so a setting is seen rather than
described.

The layout had a page of its own — `/options/keyboard`, a select and a full-size diagram — and
it is gone: which keys exist and how they are drawn are two halves of one question, and split
across two pages the gear beside the board could answer neither. `/options` redirects to
`/options/keypad`, and `static/styles/components/_keyboard.scss` went with the page, since that
diagram was the only thing that ever wore those class names. Changing the layout is the one
setting here that reaches further than its own paint: it calls `getKeysFromKeyboard` and
`startNewLesson`, because the keys the whole app types against and the language a lesson is
spelled from both follow it.

**Neither page owns its settings.** `components/LineSettings` and `components/KeypadSettings`
are the groups, and the pages are one of two ways in. The other is the design's own:
`components/ContextualSettings` — a gear at the edge of the column, beside the thing it
changes, opening the same group in place. `TypingText` and `Keypad` each render one, so all
three modes have both without knowing anything about it, and the two previews above are the one
place it is turned off (`settings={false}`) — the gear there would open the settings the page
is already showing. A gear is drawn as an opacity-0.28 icon with no box behind it, going to ink
on hover and gold while open: it shares the screen with the line being read and must not
compete with it. Whether the panel is open is component state and deliberately not a
preference — what it *holds* is, and each of those saves itself.

**Escape closes it and a click outside deliberately does not.** The gear reopens on Enter, so
tabbing back to it to shut the panel is the long way round and Escape is the only way a keyboard
had — but dismissing on an outside click would be wrong for the line's own panel, where a
keystroke anywhere is typing rather than dismissal (see [Typing loop](#typing-loop)). The
listener is attached only while the panel is open, so it can never take an Escape meant for
something else.

Both components therefore grew a column wrapper (`.wrap`, `.column`) carrying the width
and the air that used to be on the line and the board. That is what the gear is positioned
against, and it is why the panel opens inside the column rather than pushing the line out of
it.

**`whitespace` is what `hiddenChars` was**, renamed because the old name said the opposite of
what the value meant, and split from the mark it shows. Two fields rather than the design's
one three-way control, so that the control in `components/LineSettings` can put a chosen bar
back rather than a default bullet, and it saves through `processSetUserSettings` like every
other setting. It was an eye in the actions bar once, and the one preference that quietly
died with the tab.

**The caret is the character it is waiting on**, not a span between two of them: all four
shapes are that character painted differently, which is what lets the setting change nothing
about the layout. They are drawn with `box-shadow` rather than the design's borders and
padding, which would push the rest of the line along by two pixels on every keystroke. Only
the hairline blinks — the other three carry the letter on a patch of gold, and blinking one
would flash the character being read.

**Smooth caret movement is the one setting with an effect behind it.** A caret that slides has
to leave the flow, so that mode measures the current character and draws a copy of it over the
top, transitioning `transform`; the original stays where it is with `visibility: hidden`,
holding the space open. It re-measures on every keystroke, on resize and after
`document.fonts.ready`, which is what keeps it right through a line wrap and the web font
arriving. The jumping mode does none of this and is the default.

**The keystroke click is synthesised** (`utils/keySound.ts`) — one oscillator per keystroke,
~25 ms, built on the first press because a browser will not start an audio context outside a
gesture. Only a correct keystroke sounds: a typo already has the key going red. Don't swap it
for an `<audio>` element, which cannot be retriggered before it has finished.

## Learn mode

**`constants/learn.ts` is the whole of the progression, and both halves of the app run it.** The
letter order, the initial group, the threshold, the recency weight, the confidence samples, the
weakness boost — and the four pure functions over them: `lettersForLevel`, `levelProgress`,
`masteryOf` and `applyLesson`. Nothing else decides what a level unlocks or what a score means.
(`levelProgress` currently has no call site but its test: the row of coloured caps replaced the
percentage it computed. It is kept because it is the rule, not the drawing.)
That is deliberate: the server persists what `applyLesson` returns and the browser applies the
same call optimistically, so the letter caps recolour with the keystroke that finished the
lesson, and an anonymous visitor — who has no server to ask — gets the same arithmetic against
their cookie.
Two implementations of these rules would be two implementations to keep in step. It is also why
`constants/learn.test.ts` exists: the rules are the one thing here worth pinning.

**A level is complete when every letter it has unlocked reaches `MASTERY_THRESHOLD`, and that is
all.** No keystroke quota, and nothing keyed off speed — a visitor types at the speed they type,
and the same words per minute mean different things at level 3 and level 20. Accuracy and recent
consistency are what mastery is.

Three numbers shape how a score behaves — **`RECENCY_WEIGHT`** (how much of a new lesson's
accuracy replaces what came before), **`MASTERY_SAMPLES`** (the confidence factor, so a letter
typed correctly twice cannot unlock the next level on the spot) and **`WEAKNESS_BOOST`** (how
much more often a word carrying a weak letter is drawn). `constants/learn.ts` holds the values
and says beside each what it buys; don't copy the numbers here, where they can only go stale.

**A level is never taken back.** Mastery moves in both directions, which is the point of
weighting recent lessons; a letter slipping under the threshold should mean the next lessons
drill it, not that the letter it unlocked disappears from under the visitor. `applyLesson` only
ever raises the level.

**Lessons are generated in the browser, and progress is decided on the server.** That split is
the architecture: a lesson is a rendering decision and needs no round trip, while what a lesson
was *worth* is a conclusion, and a conclusion the client draws is a conclusion the client can
invent. So `POST /api/learn` accepts only what the browser counted — one entry per letter, how
often it was asked for and how often it was missed — and answers with the progress that
produced. It will not accept a level or a score.

**`utils/generateLearnLesson.ts` weights whole words by their weakest letter**, and draws
without replacement while anything is left in the pool — the comments beside `weigh` and the
`unused` set say why each of those is the rule rather than the obvious alternative.

**A lesson is `MAX_CHARS` (100) characters**, and that number is the practice catalogue's
`TEXT_MIN_LENGTH` on purpose: a lesson and a practice run are then comparable pieces of work,
which is what makes one `typing_sessions` row mean the same thing in both modes. An early level
runs its pool dry well inside one lesson, which is what the refill exists for.

**The vocabulary is `constants/languages/english/learnWords.json`**, ~630 common words, letters
only. It hangs off the language, and **only english has one** — which is what makes the mode
english-only for now: a russian layout has no word list, so the
lesson comes back empty and the page says so rather than drilling letters that spell nothing.
Adding a language means a word list and a letter order for it, and nothing else. Level one has
only ~15 words to draw on (`e t a o i` spells very little), and that is the floor of the design
rather than a gap in the list.

**The metrics panel reports the last finished lesson, not a live reading** — speed in wpm,
accuracy, and a score, each with the delta against the lesson before it. A lesson is the unit of
work in this mode, so it is the unit worth comparing; a live score would climb through the lesson
and its delta would say nothing until the end. Both readings are kept in the slice (`metrics` and
`previous`) and neither is persisted: "how did that go compared to the last one" is a question
about this sitting.

The mode's own `run` counter is what those figures come from, and it exists because the session
statistic cannot answer for one lesson: `main.sessionStatistic.start` spans the whole sitting on
purpose, since that is what one `typing_sessions` row is. `run` counts every keystroke including
spaces, where the mastery tally is letters only.

`components/TypingActions` takes an optional `statistic` node for this, defaulting to the
hits/speed/typos trio the race reads out. Learn does not show those two counters: the accuracy
above is what they were being read for. The drawing is `components/Metrics` and the three tiles
are `routes/home/Metrics`'s — practice passes its own to the same component.

**The arithmetic is `constants/metrics.ts`**, not `constants/learn.ts`, and the split is what it
says: `metricsOf` is about keystrokes and a clock, which is the same question whatever produced
the characters, where everything in `learn.ts` is about what a lesson *unlocked*. The score is
the one figure that does not travel — see [Practice mode](#practice-mode) for why.

**Speed counts only the keystrokes that landed**, which is what every other tutor's headline
number counts and what this one did not: `typed` grows on a miss too, so a run used to be
credited with the keys it got wrong. A typo already costs the time it took, and the accuracy
beside the speed is where it is charged. **`scoreOf`'s explicit `accuracy` factor is the old
cube spelled differently rather than a change of position** — `words` and `wpm` are both net of
typos now, so accuracy reaches the product three times over and the score is the number it
always was, to the character. `constants/metrics.test.ts` pins that ratio at 0.729 for exactly
that reason: the two spellings are not obviously the same one. It also puts this figure and
`/statistic`'s speed chart on one definition at last — that chart is `hits / minutes`, so the
two now differ by the five and the window they cover and by nothing else.

**The progress reaches the page through hydration, not a fetch.** `hydrationPayload` carries
`learn` beside the settings, so the level and every letter's score are in hand before the render
starts — the row of letter caps above the lesson is part of the server markup. It sits between
the figures and the line rather than under the keyboard, where the progress it reports was two
screenfuls away from the lesson that had just moved it. A page render never asks for it and never
writes: the only write is a finished lesson.

`typing_sessions` rows still say `learn` for what used to say `syllable`; migration `0004`
renames them by hand, because no schema diff would. It is only a rename because the write
behaviour did not change: the syllable mode already wrote one session per finished lesson,
exactly as the learn mode does — see [Typing loop](#typing-loop).

## Practice mode

**The catalogue is content the app ships, and it belongs to nobody.** `texts` holds
`content` / `source` / `language` and no owner: `user_id` and the caret position went with the
crud, and `user_settings.text_selected_id` with them. Three check constraints on the table are
the contract — `source` in `quotes | motivational | facts`, `language` in
`english | russian`, and `char_length(content) between 100 and 200`. The bounds are what make
"save on completion" a sane rule, and `constants/texts.ts` names the same two numbers for the
client.

**The catalogue never reaches the browser.** It is not browsable, not choosable and has no list
page, so shipping a few dozen rows to pick one from would be a list nobody is allowed to see.
`pickText` (`server/queries/texts.mts`) answers with one row: right language, not the one just
finished, and — via `NOT EXISTS` over `typing_sessions` — not one this account has already been
through. Nothing unread left means the round starts over rather than the mode running out.

**`app/routes/practice/next.ts` is a resource route** — a loader and no component, like
`app/routes/robots-txt.ts` — and the page fetches it with `useFetcher` for the first text as well
as every later one. Its header explains why that is a route of its own rather than the page's
loader, and what both query parameters (`exclude`, `language`) are for; `pickText`'s comment
explains why `exclude` is passed rather than left to the `NOT EXISTS`.

The area itself is shaped like the learn mode's (`routes/home`) — a plain block that grows to hold the
text. It was a fixed 200px box with `perfect-scrollbar` and a gradient mask top and bottom,
because a visitor's own text could be thousands of characters; 200 is the ceiling now, so there
is nothing to scroll.

**The readout is the learn mode's stat block, not the live trio**, for the same reason it is
there: a passage is the unit of work, so it is the unit worth a figure, and the panel reports
the *last finished* one with the change against the one before it. `routes/practice/Metrics`
selects, `components/Metrics` draws, and `metricsOf` (`constants/metrics.ts`) is the same
arithmetic Learn runs.

**Two tiles are Learn's and the third is not, and both halves of that are deliberate.** Speed
and accuracy carry over; the **score** does not, because a passage is anything from 100 to 200
characters and `scoreOf` multiplies by length — the number would climb with whatever the
catalogue handed over rather than with the typing. What takes its place is **Passages**, how
many have been finished this sitting, which is the one figure on the row that is about the
sitting rather than about a run, and so is also the one with no delta beside it. None of the
three is persisted, exactly as in Learn.

`npm run db-seed` fills the catalogue (`server/seed/catalogue.mts`), and **every row in it is
prose somebody might be glad to have read** — quotes, motivational lines written for this app,
and a page of things that are simply true and worth knowing: sixty rows across the two
languages. That is a rule about the race as much as about practice, since the two modes draw on
the same rows and a race is the one place a text is handed to somebody while other people watch
them type it. There was a third source, **`random-words`**, generated out of `nouns.json` — and
what it actually produced was `losing best bhva depicted michaud vancouver`: scraped proper
nouns and fragments, with nothing to follow and nothing to remember. It is deleted rather than
regenerated from a better word list, because a drill of that shape is what the learn mode is
for and its words come from a curated one — and `nouns.json` itself went with it, along with
the scraper that wrote it. See [Language data](#language-data). Migration `0009` drops the old rows and tightens the
check — the delete is hand-written, for the reason `0002`'s is. Russian is written rather than
translated, and carries only letters, commas and full stops, which is every mark both russian
layouts have a key for.

The seed's header says why it is a script rather than a migration, and why it refuses to run
over a non-empty table without **`--replace`** — which is how a catalogue that has grown
reaches a database holding the old one. Not the default because of what the delete costs:
`text_id` is `on delete set null` in `typing_sessions` and `race_results`, so a past session
keeps its keystrokes and forgets which text they were, and `pickText` then offers texts the
visitor has already been through.

## Statistic page

**Charts** are Recharts, in `app/routes/statistic/index.tsx` and nowhere else. Four bar
charts; three of them share one session row each, since they all plot the same x axis. It
replaced chartist, which was last released in 2019 and was driven imperatively — four refs,
`new Chartist.Bar(...)` in `componentDidMount`, `.update()` on every filter change, and no
`componentWillUnmount`, so the instances leaked. Recharts takes the data as a prop, which is
why all of that is gone rather than ported.

**The page opens with two lists rather than a chart, and they are not one.** *Missed most* and
*Slowest to reach* are the only readers of `press_confusions` and `presses.total_ms`, and they
come first because they are the one thing on the page that says what to work on next rather than
how it has been going. Deliberately **two orderings and no composite score**: a single "weakness"
number would have to weigh a typo against a hesitation, and nothing here knows that exchange
rate. `keyRows` / `missedKeys` / `slowestKeys` in `rows.ts` are the arithmetic, tested beside the
chart maths for the same reason it is, and the three rules they carry — a minimum sample, no
"100% accurate" entries, no zero timings — are commented beside the functions that hold them.

**The page is behind an account, and that is what decides where the data comes from.** The sums
come from the page's own **loader**, which calls `server/queries/statistic.mts` directly — the
filter lives in the query string, so changing one is a navigation and the rows arrive with it.
The loader returns `null` when there is no session and the page draws `SignInRequired` instead of
the charts. It is a real page at 200, not a redirect — a visitor who followed the Stats link is
told what is missing rather than dropped on a form.

There used to be a second way in, and keeping the two in agreement is why
`app/routes/statistic/rows.ts` is a plain module: an anonymous visitor's sessions lived in
`localStorage` under `user.statistic`, and the browser summed them itself through `localRows`.
That is gone, along with the collecting behind it — see [SSR + state hydration
flow](#ssr--state-hydration-flow). Postgres owns the filter semantics now, and they are odd
enough to be worth writing down: `from` is strictly greater and tests the session's start, `to`
tests its end against the end of that day.

The history is **not** in the hydration payload; it used to be every session ever typed with
every keystroke of each, sent on every render, and stopping that is why the summing is the
database's job.

`searchFrom` and `filterFrom` in that module are the two directions of the query string, and
they are both there so a test can hold them to each other rather than trusting them to agree.
This replaced a `useEffect` + `fetchJSON` against `GET /api/statistic` that had to keep the
answer beside the url it came from, so that a slow response could not be drawn against a newer
axis. A loader has no such race, and the endpoint is gone — `POST /api/statistic` stays.

- **Colours are tokens in `_tokens.scss` like every other colour**, and `useChartColours`
  (beside the page) is what fetches them — Recharts takes a colour as a *prop*, so something
  has to. They were written out in the component for exactly that reason and stayed light-theme
  values on a dark page: `GRID` was `#e6e6e6`, a bright hairline on `--tt-bg: #1a1918`. The
  hook is a `useSyncExternalStore` over a `MutationObserver` on `<html>`'s `data-theme`, which
  is what makes it a subscription rather than an effect that writes state — and what keeps it
  from depending on `ThemeSync` having run first. The stylesheet also keeps the height, which
  `ResponsiveContainer` needs from its parent or it measures zero and draws nothing.
- The hits/typos green and red separate by **ΔE 6.8 under protanopia** on the light ground —
  allowed only when something besides colour also distinguishes them. The legend is that
  something; chartist rendered none. Don't drop it, and don't add a third series to those two
  charts without re-checking the separation.
- **The dark values are not the light ones lightened, and the reason is worth keeping.** The
  light pair clears deficient vision largely on *lightness*: its green is much darker than its
  red. Held to one lightness — which is right for the finger inks, where nothing may shout —
  the same two hues collapse to ΔE 2.1 under deuteranopia. So the dark set keeps a deliberate
  lightness spread and re-checks: ΔE 10.9 for hits/typos and 8.8 for the three modes, every
  fill between 3:1 and 9:1 against the dark ground.
- **The speed chart draws one series per mode**, which is why `SessionRow` carries
  `speed_<mode>` keys rather than a flat `speed` — recharts leaves a gap for an absent key, where
  a zero would claim the visitor typed that mode and scored nothing. The reasoning is beside
  `SpeedByMode` in `rows.ts`. Duration is left mixed on purpose: it is a fact about the session
  rather than a rate, so combining modes does not distort it.
- **Its three fills were computed, not chosen**, and the check that produced them — all three
  pairs, under simulated colour-vision deficiency — is written out above `MODE_SERIES`, along
  with the alternative it rules out. Green and red are absent because they already mean hits and
  typos above. Re-run the check before changing any of the three; do not reason about it by eye.
- Charts with one series deliberately have **no** legend: the heading names the series. The speed
  chart has one now, because three fills cannot introduce themselves.
- SSR renders the container and no marks, since there is nothing to measure server-side.
  A chart is therefore never part of the server markup, so don't rely on one being there —
  even now that a signed-in visitor's rows are in hand before the render starts.

## Server

**Two files, and the split is the load-bearing part.**

`server/index.mts` is the bootstrap, and the one file node still runs itself. It mounts the
favicon and — under `SERVE_BUILD` — `express.static` over `build/client`, imports the race
sockets, and then either creates vite in middleware mode or imports `build/server/index.js`. The
http server itself (which the hmr websocket and socket.io both attach to) is one file further
out, `server/server.mts`, which is nothing but the outer express app and the `http.createServer`
under it. No app logic in either.

**`index.mts` also owns the process's lifecycle**, which is the other thing that cannot live on
vite's side: signal handling, an ordered shutdown, and the two process handlers. The order that
shutdown runs in, and the deliberate asymmetry between an **unhandled rejection** (logged, not
fatal — the store's background saves are fire-and-forget) and an **uncaught exception** (exits),
are commented in the file.

`server/app.mts` is the express app *and the entry of the ssr build*, so everything a request
touches is on vite's side of the line: `trust proxy` → **`X-Request-Id`** → **better-auth** →
`express.json` → `express.urlencoded` → cookie-parser → `X-Robots-Tag` → `server/controllers` →
the react-router request handler → `server/errors.mts`. Express 5 ships body-parser as
`express.json`/`express.urlencoded`, so the standalone dependency is gone.

**The request id is first of everything**, so that better-auth's own requests carry one too. An
incoming `X-Request-Id` is honoured when it looks reasonable (`/^[\w.-]{1,128}$/`) and replaced
otherwise — it goes straight back out in a response header, so it is not a value to echo
unchecked. It lands on `res.locals.requestId`, and `errors.mts` puts it in the body of a 500 as
well: the same id is in the header the visitor saw and in the log line, which is what makes a
report of "it broke" findable.

That is what keeps one module graph over the request, which is what lets a route loader
`import` from `server/queries/` and reach the same connection pool the api routers use. The
sockets are the exception — they need the http server, so they stay on node's side, and
`server/database.mts` caches its pool on `globalThis` because of it: the module is evaluated
once per graph, and in development vite re-evaluates its half on every edit.

**The react-router handler replaces `render`.** `createRequestHandler` takes the build (the
virtual module in development, the bundle under `SERVE_BUILD`) and `getLoadContext`, which is
where the express request meets the route loaders — see
[SSR + state hydration flow](#ssr--state-hydration-flow). There is no `renderToString` call of
ours left, no html shell in a template literal, and no `splitHead`.

`/robots.txt` is a **resource route** — `app/routes/robots-txt.ts`, a loader and no component —
driven by the `allowIndexing` config key. Its header says why it is a route rather than express
middleware, and why closed is the default in both config files. Nothing in `public/` shadows it.

`X-Robots-Tag: noindex, nofollow` is set by one middleware in `app.mts`, whenever `allowIndexing`
is off or the path matches the `neverIndexed` pattern there, which is the only place that list is
written down — those stay closed even once the site opens, since they are personal pages or
carry a token. `robots.txt` only asks a crawler not to fetch; the header is what keeps a page out
of the index when someone links to it from outside. A 404 adds nothing on top: a crawler does not
index an error response, and a route that also set the header would append a second copy of it.

**Four security headers sit on the middleware above it**, hand-written rather than pulled in with
`helmet`, because there are four and each is a decision: `nosniff`; `X-Frame-Options: DENY` with
`frame-ancestors 'none'` beside it, since a typing surface in somebody else's frame is
clickjacking with every keystroke going to a drill the visitor cannot see; a referrer policy,
because `/verify` carries a token in its query; and HSTS **only when `req.secure`** — set over
plain http it is a promise the deployment may not be able to keep, which is a site nobody can
reach. **There is deliberately no full Content-Security-Policy yet**, and it is the one that
would actually buy something: the react-router handler emits inline scripts to carry the loader
data across and the race mode opens a websocket, so it needs an inventory and a route-by-route
check in a real browser rather than a line in that middleware.

`controllers/index.mts` mounts `notFound` from `errors.mts` under `/api` after the api router,
which it did not have to before: what follows now is the react-router handler, and without it an
unmatched `/api` path would be answered with the 404 *page*.

**better-auth being first is load-bearing.** It reads the request body itself, and an
`express.json()` ahead of it leaves the auth client hanging — a silent stall, not an error, so
nothing points at the cause. Its mount is `app.all('/api/auth/*splat', toNodeHandler(auth))`;
the wildcard has to be named for the same path-to-regexp 8 reason as the catch-all below. In
development it sits behind vite's middleware, which passes it through — nothing under
`/api/auth` looks like a source file.

Its instance is `server/auth.mts`, its four tables `server/authSchema.mts`, and it reads
**`BETTER_AUTH_SECRET` from the environment** (deliberately not from `default.cjs`, which is
committed). Two of its options carry their reasons beside themselves in that file:
`requireEmailVerification` and `databaseHooks.user.create.after`.

**There is a second way in, and it is off until it is configured.** `socialProviders.google` is
spread into the options only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are both set —
`googleEnabled`, exported from the same file, is what says so, and `/authorization/sign-in` and
`/authorization/sign-up` each read it through a loader of their own so that the button is drawn
only where the endpoint would answer. With no provider `/api/auth/sign-in/social` refuses with
`PROVIDER_NOT_FOUND`, and a button leading to that is worse than no button. Four things about it
are decisions:

- **It is a *web* OAuth client and not the desktop one mail uses**, and it needs
  `<origin>/api/auth/callback/google` registered as a redirect uri for every origin the app is
  served at. `GoogleAuthConfig` in `server/config.mts` says so beside the type; `.env.example`
  says it again where somebody setting it up will be looking.
- **`account.accountLinking` names google as a trusted provider**, and that is what makes it
  safe rather than what makes it risky: without it, a google sign-in for an address that already
  has a password here is *refused* rather than joined, leaving a visitor with a working account
  they cannot reach. Google asserts the address, which is proof our own unverified sign-up form
  is not — and the default the other way round would refuse exactly the case that needs it.
- **`hydrateStore` clears `tt_anonymous_id` and `tt_anonymous_state` whenever the request
  carries a session**, and that is where it belongs rather than in a form: the email sign-in
  handler clears them itself through `clearAppData`, and a social sign-in never passes through
  any handler of ours — it comes back from google as a fresh document request. Only when one is
  actually present, or every page a signed-in visitor loads would carry two pointless
  `Set-Cookie` headers.
- **`/settings/account` asks whether there is a password before offering to change one.** An
  account made through google has a `google` row in `account` and no `credential` one, so the
  form would ask for an old password that never existed and better-auth would refuse in its own
  wording. Its loader reads `auth.api.listUserAccounts` — and asks for the session itself first,
  because the layout's loader and this one run in parallel and a redirect thrown up there is not
  something this one can count on having happened yet.

No migration went with any of it: `account` already carried `providerId`, `accessToken` and
`scope`, since those are better-auth's own columns.

**better-auth requires an `Origin` header** and answers `403 MISSING_OR_NULL_ORIGIN` without one
— its CSRF protection. A browser always sends it on a non-GET; `curl` and bare `fetch` do not, so
a script driving the API has to set it, and a test server has to run with a `publicUrl` matching
its own port or `baseURL` will not match what it sends.

The catch-all is `app.all('/{*splat}')`, not `app.all('*')`: express 5 parses routes with
path-to-regexp 8, where a bare `*` is a syntax error and a wildcard must be named. The braces
make the segment optional — `'/*splat'` alone matches every path **except** `/`.

**Head metadata has no library, and no longer needs a trick either.** `app/root.tsx` renders the
whole document, `<Meta />` and `<Links />` sit in its `<head>`, and every route module exports
a `meta` function. `react-helmet` went before this and is not coming back; `splitHead`, which
cut React 19's hoisted `<title>`/`<meta>`/`<link>` prefix off the front of a `renderToString`
result and moved it into a hand-written `<head>`, went with the shell.

`constants/meta.ts` is the copy and the tag builder, not a route table any more: `copy` holds a
title and a description per section, and `pageMeta(args, copy.x)` turns one into the seven or
nine tags every page carries. **A route that exports no `meta` inherits its closest ancestor's**,
which is what the old longest-prefix matching was for — `/race/laps` and
`/authorization/sign-out` say nothing of their own and get their section's.

**`site` in that file is the app's name, and it is the only place it is written down for
anything the browser draws** — the titles, and the wordmark in `components/Logo`, which renders
`{site}` rather than a literal. It was spelled three ways at once: `touchtotype` in the logo and
the mail's mark (which is what `design/`'s mock spells it, so the logo was following the design
rather than drifting), `Touch to type` here and in the mail's `from`, and `touch-to-type` in
`package.json`. It is **Touch to Type** now, and the repo identifier is deliberately left alone —
an npm name is lowercase-kebab by convention and is not a thing anybody reads.

Two copies are left and each is a boundary rather than an oversight. The **mail chrome** takes it
as data: `server/email-templates/index.mts` imports `site` — by a *relative* path, since node
loads that half of `server/**` itself — and hands it to `layout.{html,txt}` as `<%= site %>`,
beside the theme it already passes the same way. The **`from` name** in
`server/config/default.cjs` is a literal, because the `config` package `require()`s that file as
CommonJS and it can import nothing of ours. The gmail address and `touchtotype.com` in
`components/Email` are addresses, not the name, and do not follow it.

Two kinds of head content, and the split is what it always was:

| what | where | why |
|---|---|---|
| `charset`, `viewport`, `data-theme` on `<html>` | `app/root.tsx`'s `Layout` | never varies by route |
| `title`, `description`, `og:*`, `twitter:card`, `canonical` | `pageMeta` | per route, and must follow client-side navigation |

`canonical` and `og:url` are absolute, so `pageMeta` needs the public origin, and it reads it
out of the **root loader's data** through `matches[0]` — `publicUrl` is a deployment fact, and
that is how it reaches a function that also runs in the browser. It is empty when `PUBLIC_URL`
is unset in production, and then both tags are left out rather than emitted with an `undefined`
origin. There is no `og:image` yet — nothing in `public/images` is a suitable 1200×630 card.

**A route-by-route check is the only thing that catches an SSR regression**, since nothing
renders in the test suite. Worth scripting each time: walk every url and record its status, its
`<title>`, whether anything hoistable leaked inside `#root`, and the `X-Robots-Tag` — then diff
that before and after. Include `/race/nope`, `/practice/next?language=english` and an unknown
path, and run it against **both** `SERVE_BUILD=1` and the dev server: the two load different
module graphs and have diverged before.

REST routers, all under `/api` (`server/controllers/api/index.mts`):

| Mount | Routes |
|---|---|
| `/api/auth` | better-auth's own, mounted separately in `app.mts` — sign up/in/out, verify, reset, change password, delete account |
| `/api/user` | `GET` the hydration payload, `PATCH` the settings |
| `/api/learn` | `POST` one finished lesson's per-letter tally; answers with the recomputed progress. There is no `GET` — the progress rides down with the hydration payload |
| `/api/statistic` | `POST` a session. `GET` is gone — the statistic page's loader reads the rows out of `queries/statistic.mts` directly |

There is no `/api/text` any more. It was the text mode's crud, and the mode has none: the
catalogue is read through `queries/texts.mts` by a resource route, the way the statistic page's
loader reads its rows.

**Every one of ours sits behind `controllers/api/authenticate.mts`**, which asks better-auth for
the session behind the request and hangs the account on `req.authUser`. Sessions are rows in
`session`, so authenticating is a lookup rather than a signature check and a logout is a delete.
`fetchJSON` in `store/slices/fetch.ts` sends the cookie and clears all app data on a 401 —
prefer it over raw `fetch`. There is nothing to retry: better-auth renews its own session.
**`/api/auth/*` is exempt from that clearing, and has to be**: a 401 from better-auth's own
routes is an answer rather than a lost session — it is what a password that did not match the
address comes back as — so a visitor mistyping one on the sign-in form was signed out of the
anonymous state they still had, and told so in a message about a session they never held. The
sign-in and sign-up forms show that refusal themselves, over the submit rather than under
either field, since which of the two was wrong is exactly what better-auth will not say.

**And every one that writes sits behind `controllers/api/rateLimit.mts` as well** — 120 writes a
minute per account, shared across the three of them, answered with a 429 and a `Retry-After`.
The number is a ceiling on abuse rather than a budget anybody types against: a finished lesson
or passage is one write a minute, and the settings save is throttled to one a second, so
dragging the metronome slider for a solid minute is the busiest a real visitor gets and still
leaves half of it unused.

It is **`express-rate-limit` configured**, not a counter of ours — that was written by hand
first, and forty lines of `Map` was the wrong trade for one reason: the counting is the easy
half. What the library is actually for is the store behind it, and an in-process counter is
wrong the day there are two servers — which is then a `store:` option rather than a rewrite.
Three of its settings are decisions: **`keyGenerator` returns the account id**, so which of the
addresses in an `x-forwarded-for` belongs to the visitor stays a question for one place (see
below) rather than two, and the two `validate` checks it turns off are the ones that only matter
to a limiter that keys by address; **`standardHeaders: 'draft-7'`** rather than the newer
draft-8, which puts a hash of the key in the header — a stable pseudonym per account on every
response is a thing to have a reason for; and **`handler` hands the refusal to `next()` as an
`APIError`**, so a 429 carries the request id and is logged beside every other refusal.

**`/api/auth` is not in it, because better-auth rate-limits itself** — and by default, in
production only. Its own rules are already the tight ones: three requests per ten seconds to
`/sign-in*`, `/sign-up*`, `/change-password*` and `/change-email*`, three a minute to the
password-reset and verification-email paths, a hundred per ten seconds to everything else.
Don't add a second limiter in front of them, and don't loosen `rateLimit` in `auth.mts`.

**What is worth checking there is the address rather than the numbers.** better-auth keys by IP,
reads it from `x-forwarded-for`, and — with no `advanced.ipAddress.trustedProxies` set — refuses
a header carrying *more than one* address, falling back to a single shared bucket for everybody
it could not identify. That is three sign-ins per ten seconds across the whole site, and anyone
can put themselves in it deliberately by sending an `x-forwarded-for` of their own for the proxy
to append to. express's `trust proxy` does *not* cover it: better-auth reads its own options.

**Which of the two ways out to take is a deployment fact, so it is a config key rather than a
literal**: `clientIp` — `CLIENT_IP_HEADER`, one header the platform sets *and overwrites*
(`cf-connecting-ip`, `fly-client-ip`, `true-client-ip`), or `TRUSTED_PROXIES`, the proxies' own
addresses and CIDR ranges, which is what lets the forwarded chain be walked from the right.
`auth.mts` passes each only when it has a value, since an empty `ipAddressHeaders` would mean no
header is read at all rather than the default one — and **a header a client can set for itself is
worse than none**, being an unlimited number of sign-in attempts under as many identities as
somebody cares to invent. Unset is the honest fallback rather than a guess, and
`server/index.mts` says so on start-up in production, where the limiter is on.

**The request itself is `utils/api.ts` and the store holds only what a response *means*.**
`requestJSON` builds the request, parses the answer and hands both back; `fetchJSON` is the
seven lines around it that put a message on screen and clear the app on a 401. The split is the
rule the store is being walked towards — what is not state does not live in a slice — and what
it buys immediately is that anything may import the client without reaching for a store first.
The api's own types (`FetchResponse`, `RequestParams`, `ResponseData`) moved with it and are
no longer in `store/types.ts`.

The same module exports the two ways in: `getSessionUser(headers)` for express's node headers,
and `getSessionUserFromRequest(request)` for a loader, which is handed a web `Request` and so
already has them in the shape better-auth wants. Both go through one lookup.

The routers hold almost no logic. The queries live in `server/queries/` — `statistic.mts`,
`texts.mts`, `settings.mts`, `learn.mts`, `race.mts` — and each was written and checked against real rows
before anything routed to it. Two of them carry more than queries and say so in their own
headers: **`learn.mts`** is the only place the shared arithmetic in `constants/learn.ts` is
persisted, and **`settings.mts`** holds the two whitelists, which are the point of that module as
much as its queries — the controllers it replaced wrote whatever arrived (`user.set(body)`), so
a settings request reached fields no form owns.

**`user_settings` is flat and the store is not.** `user.line` and `user.keypad` are eleven
columns — `line_*` and `keypad_*` — for the same reason the metronome is two: a check
constraint can guard a column and cannot guard a key inside a json blob. The nesting is rebuilt
in `controllers/api/user.mts`, which is the only place that mapping is written down — `payload`
one way, `patch` the other.

**Every value those columns may hold is `SETTING_VALUES` in `constants/defaultState.ts`, and
three things read that one table**: the union types below it, which are *derived* from it the
way `LanguageName` is derived from `LANGUAGE_NAMES`; the `check` constraints in
`server/schema.mts`, built through the `oneOf` helper there rather than written out again; and
`PATCH /api/user`, which refuses anything outside the list with a **400**. That last one is the
half that was missing: the whitelist in `queries/settings.mts` is over *keys*, so every value
but `keyboard` went to postgres unchecked and a bad one came back as a 500 with the generic
message — which is the wrong answer to a request that was simply wrong, and is the exact
reasoning the `keyboard` check already carried. `METRONOME_MIN_MS`/`MAX_MS` are the same idea
for the one setting that is a range rather than a set: the slider, the controller and the
column's own constraint (migration `0012`) are three readers of two numbers.

Errors: throw `APIError` (`server/utils/APIError.mts`); `server/errors.mts` normalizes those into
JSON. It used to normalize mongoose's `ValidationError` too; nothing produces one now — the
controllers validate what they accept and postgres refuses the rest with a constraint.
`readme.md` documents the intended status-code semantics.

**The two branches of that handler are not symmetric, and that is the point** — an `APIError` is
a decision a controller made and its message goes back **verbatim**; anything else is ours,
unexpected, and answered with the **generic** status message plus the request id, so a failing
query cannot answer the browser in postgres's own wording. `server/errors.mts` comments both
branches, the range of statuses it will honour, and the `headersSent` bail-out.

**`server/utils/log.mts` is the only sanctioned way to say anything**, and one module to swap for
pino later. Its header explains the line format, why it writes to `process.stdout` rather than
`console` (that is what lets the tree ban `no-console` without an `eslint-disable` per call
site), and why a caught error has to go through `errorFields`.

Schema: two files, and the split is deliberate. `server/authSchema.mts` holds better-auth's four
tables (`user`, `session`, `account`, `verification`) — its contract, regenerated when the
library or its plugins change, so nothing of ours belongs in it. `server/schema.mts` holds ours
(`user_settings`, `texts`, `typing_sessions`, `presses`, `press_confusions`, `learn_progress`,
`learn_letters`, `race_results`), which hang off its
`user` by a `text` foreign key because better-auth generates string ids rather than uuids —
except `texts`, which is shipped content and hangs off nobody.

Three of those columns exist for the statistic rather than for the app — `presses.character`,
`press_confusions` and `presses.total_ms` — and `server/schema.mts` says beside each what it is
for and what it would cost to record the obvious thing instead. All three are read by the two key
lists at the top of `/statistic` and by nothing else — see [Statistic page](#statistic-page).

**`typing_sessions.mode` is not a preference.** It is which mode a *saved* session was typed in,
and it has to be stored because the row outlives its page and the statistic filter has no other
way to know. Per-character rows merge across modes safely (a weak key is a fact about the finger);
per-session speed does not — learn lessons are short words over a handful of letters, practice is
real prose with punctuation and capitals, and a race is a shared text typed against other people.
A speed chart that mixes
them moves when the mode changes rather than when the typing improves, which the page's mode
filter defaulting to *all* modes currently does.

Both are registered on the drizzle instance in `server/database.mts`, which is where the adapter
looks its tables up — and **the adapter finds a column by the javascript property, not the SQL
name**, which is why the properties stay camelCase while the columns are snake_case.
`drizzle.config.mts` must list both files or a diff silently omits one.

**Get better-auth's expected shape from the library, never from a doc page:**
`node -e "import('better-auth/db').then(m => console.log(m.getAuthTables({})))"`. The Drizzle
adapter page, for one, names a package (`@better-auth/drizzle-adapter`) that is not the import
path to use (`better-auth/adapters/drizzle`).

Mail: nodemailer over Gmail OAuth2, templates in `server/email-templates/`. Send through
`server/utils/sendMail.mts`, never `transporter.sendMail(opts, cb)` — the callback runs on
nodemailer's own stack, so an `APIError` thrown inside it misses the promise chain and reaches
`process` as an uncaught exception. That is not hypothetical: signing up used to kill the server
rather than answer 503. The three OAuth values come from `MAIL_CLIENT_ID` / `MAIL_CLIENT_SECRET`
/ `MAIL_REFRESH_TOKEN` in the environment (see `.env.example`), and unset is the normal local
state — sign-up then answers as usual and delivers nothing. **`npm run mail-token`
(`scripts/mail-token.mts`) is what mints the third of them**, and it is a script rather than a
note because the token is not a one-off: google expires the refresh tokens of an app it still
lists as *Testing* after seven days, so publishing the consent screen is part of wiring mail up
rather than a later tidy.

Two messages, `email-verification` and `password-reset`, compiled **synchronously** at import
and both taking better-auth's `url` verbatim. `server/email-templates/index.mts` says why
synchronously, and why nothing mails a password any more.

**A message is two files and the chrome is two more, and both axes are deliberate.**
`layout.{html,txt}` is the chrome — the mark, the hairline, the footer and the dark-theme
block — so that what is the same in every message is written once; `<name>.{html,txt}` is
only what sits inside it. And every message exists in **both** html and plain text, sent
together as `EmailContent`, because html alone is one more reason for a spam filter to hold
a transactional mail. The two halves are written rather than generated from one another, so
the wording is a thing to keep in step by hand.

**`server/email-templates/theme.mts` is the one place in the tree allowed to hold a colour
outside `_tokens.scss`**, and the templates hold none: a mail client resolves no custom
property and sees no stylesheet of ours, so the tokens are copied out there as literals —
`light`, `dark` and the `font` stack — and handed to every template as data. It used to be
literals in the markup, **forty-one hexes and seven copies of the font stack across three
files**, under a comment telling the next person to grep for them; the rule now is the one
every other colour follows, which is that it is written down once. Light is inline on the
elements, because a client that drops `<style>` still has to draw the mail; dark is a
`prefers-color-scheme` block that only Apple Mail and Outlook honour, and it is not a second
design but what stops a client inverting the message on its own guess.

`button.html` is the third thing written once: the one call to action a message has, which the
two of them had a copy of each. It reaches a body template as a **function** rather than as
markup — `<%= button({ label: '…' }) %>` — because only the caller knows the label while the
link is already in hand in `index.mts`. It is a `<td>` carrying the border and the padding
rather than an `<a>` carrying them, because Outlook draws mail with Word's engine and ignores
padding on an inline element.

Config: the `config` package, reached only through `server/config.mts` — which forces
`NODE_CONFIG_DIR` to `server/config`, declares `AppConfig`, and exports the typed `get` every
call site uses. `default.cjs` holds dev values; `production.cjs` reads `env.dbhost`,
`env.dbport`, `env.dbuser`, `env.dbpassword`, `env.PORT`, `env.ALLOW_INDEXING`,
`env.PUBLIC_URL` and the `clientIp` pair (`env.CLIENT_IP_HEADER`, `env.TRUSTED_PROXIES`). Both are CommonJS because the `config` package `require`s them by name, and
both ports go through `Number()` there since `AppConfig` declares them as numbers. **`AppConfig`
declares no secret at all** — `database`, `mail`, `googleAuth`, `port`, `allowIndexing`,
`publicUrl`, `clientIp` and nothing else, with `mail`'s OAuth trio and `googleAuth`'s pair read
out of the environment inside `default.cjs` the way the database credentials are;
the two real secrets (`PGPASSWORD`, `BETTER_AUTH_SECRET`) never enter the config
layer, and the `secretKey` that signed the retired JWT pair is gone outright. Deploy target is
Heroku (`Procfile`, `heroku-postbuild`).

## Race mode

It was "(work in progress)" in this heading until a lone visitor could race, and what is left is one
thing rather than a list: **races live in memory**, so a restart takes any race in progress with it
and the mode cannot span two processes. `store.mts` is the seam that closes it.

Socket.IO on namespace `/races`. The handshake asks `getSessionUser` for a better-auth session
and falls back to the `tt_anonymous_id` cookie for someone watching without an account
(`server/controllers/modes/race/socket.mts`) — it used to decode a `tt_access` JWT and tell an
expired one apart by its error name, where a session either exists or does not.

**Races live in `store.mts`, and that module is the seam rather than the storage.** Behind it is
still a module-level array, so races don't survive a restart and won't work across dynos — but
nothing outside that file knows it, which is what makes redis a change to one module instead of
to `Race`. The two lookups carry the rules the array cannot, and both were bugs before they were
functions: **`findByParticipant` ignores a finished race** (it used to answer with any race
carrying you, and since nothing ever removed one, the first race a visitor ran locked them out of
every other one for as long as the process lived), and `findOpen` only offers a race still in its
lobby.

**A race takes its text from the `texts` catalogue**, through `pickText` with no `userId` — the
same rows `/practice` draws on. It had a corpus of its own, `racesTexts.json`, which held exactly
one text fifteen characters long; the catalogue's check constraint keeps a text between 100 and
200 characters, and a race and a practice run become comparable pieces of work. `RaceOptions.textId` carries the row
so a finished race can be saved as a session.

**Which language it picks in is `RACE_LANGUAGE` (`constants/race.ts`), and it is the mode's
answer rather than the visitor's.** It followed whichever keyboard they had chosen, which reads
as respect and is the opposite at this much traffic: `findOpen` matches on language, so two
visitors on different layouts could never be put in one room and each of them raced alone while
the other was on the site. One language is what makes a race a race. `quick start` therefore
takes **no argument at all** — the language used to come off the wire and be checked with
`isLanguageName`, and that refusal is gone with it.

The plumbing around it stays general on purpose: a race still carries a language and `findOpen`
still matches on one, so the day there are two rooms' worth of people this is one line to
delete. What the visitor is told is `LanguageNote` in the route module, which is drawn only when
their own keyboard is set to something else — switching that setting is not enough on its own,
since their system layout is what decides which characters arrive, and no setting here reaches
it.

**What is in those rows is a race decision as much
as a practice one** — every one of them is prose worth reading, and the word drills that used to
be a third of the catalogue are deleted; see [Practice mode](#practice-mode).

Client→server events are **four, bound in two places**, which a reconnect has to respect:
`get active race`, `get race` and `quick start` are bound once at connect in `socket.mts`;
`type` — the one a race actually runs on — is bound per racer in `Racer.setSocket`, so a visitor
who has not joined cannot emit it. All four are callback-style, and **`type`'s ack answers on
every path, success included** — the client only marks a chunk sent when one arrives, so a
silent success would leave it unable to tell a chunk that landed from one still in flight, and
unable to offer a refused one again. It used to advance optimistically before the emit, which
meant a `Wrong string` was never re-sent: the racer typed to the end while the server still held
them mid-text, and nothing finished them but the 30 s deadline. One chunk is on the wire at a
time for the same reason — the server matches a chunk against the text it has *left*, so a
repeat would be refused. There was a fifth, `start`, behind a **Start
game** button: joining is the whole of asking for a race now — `addRacer` opens the lobby itself.
That button was the second of two, and both are gone for one reason: opening the section is the
whole of asking, so nothing between the url and the start line is a decision anybody is making.
Server→client: `registered`, `move` (status + optional counter/users), `error`.

**`type` carries a typo count beside the characters, and it is the one number on the wire that is
reported rather than observed.** A typo never leaves the browser as text — the client sends only
what was right — so the count is the only way the *rest of the field* can be shown an error
column at all, which the design's lanes have. It sits between the string and the ack because
socket.io wants the ack last. What it is **not** is a record — nothing is decided by it, and a
session is still written by the client that counted the keystrokes.

**Which means the client's `sendTyped` has to test the count as well as the characters.** It is
a `_.throttle` (it was called `debounceSocketEmitType`, which named the wrong thing), and it
bailed out on an empty chunk — so a burst of typos, which moves no characters, went nowhere and
the Errors column on everybody else's screen sat still until the racer got the key right. The
guard is now "no characters *and* no typo since the last ack", and both `sentText` and
`sentTypos` move only on the ack. Both halves of that are load-bearing: an empty chunk is
something `Racer.type` accepts, so testing the characters alone would let the follow-up call
the ack makes keep the wire busy with empty chunks for the whole race.

`Race` (`Race.mts`) is a status machine: `created` → `waiting for racers` (the lobby's two
clocks) → `final countdown` (3 · 2 · 1 · Go) → `start` → `ongoing` (polls progress every 500 ms)
→ `endend`. Idle races self-destruct after 1 hour.

**There are five ways a race can end, and four of them exist because it used to have only one.**
The last racer finishing is the obvious one. Then: a 30 s deadline armed by the *first* finisher
(`racerFinished`), because otherwise a racer who walks away at forty percent leaves the whole
field watching a track that never ends; every remaining racer having dropped (`dropRacer`); the
last racer leaving a lobby; and the idle hour. **Every timer a race owns is a field so that
`end` can stop it** — a countdown still in flight used to walk the machine on past the finish,
into `ongoing`, after the race had been called. `server/controllers/modes/race/Race.test.mts`
pins all of that, and it is the reason that file exists.

`end()` then hands the race to `onEnd` after a minute, which is how the store forgets it. The
minute is deliberate: the results are worth answering by id after the flag, so a reload of that
page finds the race rather than an error — and nothing is waiting on it, since
`findByParticipant` treats a finished race as over immediately.

**The lobby runs on two clocks, and the start rule is whichever fires first.** It used to fill
the empty lanes with pacemakers instead — `Bot.mts`, a `Racer` with no socket driven by an
interval, calibrated to a multiple of the fastest human in the room. That is all deleted:
`Bot.mts`, `BOT_CPM`, `BOT_FACTORS`, `botCpm`, `Race.humanPace`, `isFilling`, `armFill`,
`addBot`, the `'bot'` member of `ParticipantType` and `RacerView.bot`. A clock the visitor can
watch beats a field they will later work out was machinery.

| | value | what it is for | moved by an arrival? |
|---|---|---|---|
| `OPEN` | 15 s from when the room opened | the longest anybody waits, and the "nobody came, run it alone" trigger | **never** |
| `GRACE` | 5 s, armed by the second racer | there is a race to be had, so what is left to wait for is stragglers | yes, wound back by each |
| `CAPACITY` | 5 | the room is full and there is nothing left to wait for | — |

`lobbyTick` is the only thing that reads them: it re-derives the answer from the deadlines every
second rather than trusting a timer, so an arrival or a departure moves the start by changing a
deadline and calling it again. Three things follow:

- **`OPEN` never moving is what makes a trickle of arrivals structurally unable to hold the
  start line.** There was a `LOBBY_MAX` bolted on beside a single reset-on-arrival clock to fix
  exactly that, and it is gone: the long clock *is* the cap.
- **A departure can only bring the start forward.** `dropRacer` takes `graceAt` away when the
  room drops back to one — the thing it was waiting for was stragglers to a race, and there is
  no race to straggle to any more.
- **The counter counts to the gun, not to the end of the lobby.** `TO_THE_GUN` is what
  `lobbyTick` adds, so the number runs straight into `finalCountdown`'s three-two-one instead of
  resetting from 1 back to 3, which reads as the start slipping away. The only thing that
  changes when a second racer arrives is the wording — *Waiting for racers* becomes *Starts in* —
  and the number dropping with it is the good news.

**`isOpen` and `isJoinable` are two questions that were one predicate, and that was a bug.**
`isOpen` asks whether a racer has raced yet, which is still true a second before the gun — that
is what decides whether `dropRacer` takes their lane away or leaves it on the track. `isJoinable`
asks whether a newcomer may be put in, and it stops at `final countdown` and at `CAPACITY`:
handing somebody a text a second before the gun is the worst thing the mode can do to them.
`findOpen` reads the second one.

**`CAPACITY` is 5, and the reason is not that a bigger race is more fun.** The failure mode at
low traffic is two visitors who were both here and got put in separate rooms, which is exactly
what a fourth arrival at a cap of three does. `LANES` (2) is a different number doing a different
job: how many lanes a *waiting* room draws. One empty lane beside you reads as room for somebody
and two read as nobody came, so the table starts at two and grows — which means a seat is only
waiting in advance for the second racer, and a third makes the table jump. That is the right way
round; the jump is rare and it is good news.

**A race of one is a lap against the clock, and it is drawn as one.** The lanes give a solo
finisher their speed and their errors, and `Lanes` withholds the cup — a gold trophy for beating
nobody is the kind of flattery that makes a visitor trust the rest of the screen less.
`fieldSize` in `race_results` is 1, which the `place between 1 and fieldSize` check is happy with.

**What a solo race is actually buying is worth being clear about, because it is not company.**
Two visitors can never both be sitting in separate empty rooms — `findOpen` puts the second into
the first's. What they can do is miss each other in *time*: the joinable window is `OPEN` out of
a whole cycle of lobby plus a minute or two of typing, so two people who are both around meet
maybe one attempt in eight. A solo race does not fix that; what it fixes is that the first
visitor is still on the site at all when the second arrives, typing for a minute rather than
leaving after thirty seconds of an empty screen. Presence is bought at the cost of availability,
and **Race again** is the only thing that converts one back into the other — which is a reason
not to bury it.

**A racer's identity comes from `constants/race.ts`** — 40 animals, and a name that carries the
animal ("Swift Otter"), **drawn at random from whatever the race has not handed out yet, and
lasting exactly one race**. The draw is from what is free rather than from the whole list,
because two racers sharing an animal would be two identical drawings in two lanes; past forty
racers there is nothing left and the whole list is offered again. It was seeded from the
account id or the anonymous cookie token for a while, on the grounds that being the Otter every
week means something — and the wiring never delivered that (`addRacer` passed no seed, so the
animal came from the racer's *position* in the room), which is worth knowing because the shape
is what was wrong rather than the code: an identity that follows the visitor lets a cleared
cookie change who they appear to be, and puts two strangers in the same seat of two rooms in
the same costume. `RacerView.id` is **opaque and race-scoped**; it used to be
`participant` — the account id, or the anonymous cookie token the handshake accepts as identity —
and that went out to every other racer in the room. `RacerData.you` is how a client now knows
which lane is its own.

**The forty drawings are `constants/animals.json`, and `components/Animal` is what renders one.**
That is a wrapper component where the [icons rule](#icons) says there should not be one, and the
reason is that lucide's rule does not reach: an icon is `import { Flag }`, chosen where it is
drawn, and an animal is chosen by the *server* — the name arrives over a socket, and no import
takes a string. So the drawing has to be data, and something has to turn data into elements.

**It is inlined rather than served from `public/images/`, for what `currentColor` then buys.** The
lane's own colour reaches the animal by plain inheritance, so which lane is yours (gold) and which
theme is on are both already answered — where an svg behind `background-image` is a separate
document that no page variable can reach, and the alternative, `mask-image`, reads alpha only and
paints a solid square wherever it is unsupported. The cost is ~38 kB of path data, which rolldown
puts in a chunk of its own (`Animal-*.js`, ~13 kB gzipped) that only a visitor who opens the Race
section loads. It also means Laps can draw thirty rows without thirty requests.

The data is json for the reason the language corpora are: 39 kB of generated path strings is not
a file `@stylistic/max-len` should be run over. `constants/race.test.ts` is what holds it to
`ANIMALS` — a name with no drawing is an empty lane, and no build or typecheck can see one, since
`Animal` takes a `string` on purpose (a name off a socket is not proof). `server/utils/transports.mts`
and the thirty svgs in `public/images/transport/` are **deleted**; `RacerView.animal` replaced
`RacerView.transport`, and the two are what the identity already carried.

**A racer's time is the race's clock, not their own.** `Race.startedAt` is stamped when the gun
goes off and `RacerView.time` is milliseconds from it — one anchor for the whole field, which is
the whole of what makes two times in one race comparable. It used to be `start` and `end`, two
epoch timestamps, and `start` was stamped when the racer joined the **lobby**: whoever waited
longest for the countdown appeared to have taken that long over the text. `time` being absent is
also how a finisher is told from a racer still going, so it replaced both fields rather than
joining them.

**The lanes are the screen, and waiting, racing and finishing are what happens in them.** That is
the design (`design/race.dc.html`) and it is what the mode is built on now: one table —
place · racer · progress · speed · errors — that never changes shape, so nothing about it moves at
the gun or at the flag. `app/routes/race/Lanes/` is all three states, and four things in
it are decisions rather than markup:

- **A lane is a hairline with a fill on it.** The dashed road and the chequered flags at each end
  went with the redesign: at three lanes to a screen the flags were the loudest thing on it, and
  the fill already says where everybody is.
- **Every lane has a colour, and it is the racer's rather than the row's.** `--tt-racer-1…4` are
  four hues at rule weight, spread around the wheel and away from gold's ~85, all at one
  lightness so no lane shouts over the caret — the same convention the finger `-line` set
  follows. The lane wears one custom property, `--lane`: the animal takes it whole and the road
  under it is `color-mix`ed back to 55%, because the drawing is what the eye is meant to find
  and a rule as loud as it would make every lane two things to look at. **Yours is gold whichever
  lane it is**, and that rule is written after the four so it wins on source order — the same
  "a state outranks a finger" shape the keypad uses. The index is a `data-lane` attribute and it
  is the racer's position in the server's order, not the row's: the rows re-sort at the flag, and
  a lane changing colour there would read as a different racer.
- **The animal is placed *inside* the track**, `calc(progress * (100% - var(--mark)))`, rather
  than centred on the progress point. Centred, a 36px drawing hangs half over each end — so the
  nose would claim a progress the fill under it does not show.
- **Empty seats are drawn while the race is open**, up to `LANES` (2) and no further. A second
  racer then fills a row that was already there instead of pushing the text and the keyboard
  down the page; past that the table grows, which is rare and is good news.
- **The rows keep the server's order while the race is on and are sorted once at the flag.** A
  place is read out of `rank` either way, so the numbers are live; it is the *rows* that hold
  still, because a table re-sorting under you mid-word is one more thing to follow.
- **The cup goes up with a racer's own finish, not with the flag.** A place is final the moment
  they cross the line — anybody still typing can only finish later, and `rank` puts a later time
  behind an earlier one — so the news is worth having then rather than after the last lane comes
  in. The room for it in the place column is reserved at the gun (`.placed`, which is why the
  class is on `started` rather than on `finished`): cups arrive one racer at a time, and a column
  widening under them would move every lane on the screen mid-word.

**Speed is a lane's own number, and the race's clock is what makes that possible.** `RacerData`
carries `elapsed` — how long ago the gun went off — and the client anchors its own clock to it.
An age rather than a timestamp on purpose: a browser whose clock is ten minutes out still reads
every lane right, and a racer who reloaded mid-race gets the anchor back. It is re-read on each
`move` rather than on a timer of its own, so a figure on a lane is exactly as old as the broadcast
that moved it.

**The count sits beside the mode's name, in every state.** It was 160px of gold across the middle
of the screen, which put it in front of the lanes it was counting down to. `ModeHead` grew an
`aside` for it — the one thing a mode may put on the right of its own name — and the **Race
again** button takes the same place after the flag, because it answers the same question: what
happens next.

**`constants/race.ts` owns the ranking and the two figures.** `rank` places finishers by the clock
and everyone else behind them by how far they got; `ordinal` spells a place and `cpm` a speed. They
are there rather than in the component because a saved result has to say the same thing the
visitor was shown. There is no clock among them: nothing in the mode prints a time, so the
`raceClock` that formatted one is gone — bring it back with the column that needs it.

**What is left over after the flag is one sentence, and one rule decides it** — **a race may not
be a place to lose**. The table already carries everybody's place, speed and errors, so
`Results/` is only what the table cannot say: the gap to the lane *directly ahead* (the smallest
one there is, and the one worth another go at) rather than to the winner, the accuracy, and the
offer of an account. Nobody is labelled last and there is no "you were beaten by" anywhere. The
podium this replaced showed the field a second time; the design's own note says so.

The wire types the result screen shares with the route module are in `types.ts` beside them, since
a component may not import a route module.

**The race mode never called `addTouch`, and that was a real bug rather than a design.** Learn and
Practice both tally through it; race's own `onType` did not, so `main.sessionStatistic` stayed
empty for a whole race — the accuracy at the flag was *always* missing, and the session a race
filed recorded no keystrokes at all. The handler tallies now, `(rest[0], char)`, which is also
what feeds the typo count going up the wire.

**Accuracy is read off the lane, and the two figures it needs are already there.** A lane carries
how much of the text a racer got through and the typo count they reported, and the server saw a
typo no other way — so those two *are* the accounting rather than a second one, and
`accuracyOf` (`constants/metrics.ts`, the same one `metricsOf` uses) turns them into the figure.
`Results` takes `textLength` and works it out itself.

It was snapshotted out of `main.sessionStatistic` at the flag, and had to be: putting the result
screen up unmounts `TypingText`, and `useTypingLoop` zeroes the session statistic when the surface
unmounts, so reading it there would have read zero. That number was right and could only be read
once — a reload found the race again and still had no keystrokes left to count. Reading it off the
race is what makes the whole result survive a reload rather than most of it, and it took a
`hits` prop, an `accuracy` state and the snapshot in `end()` out with it. `typos` stays a prop:
that one goes up the wire.

**A finished race is written down twice, by different halves of the app, and neither write can
produce the other.** The *session* — what one person typed — goes from the client through
`processAddStatistic({ mode: 'race', textId })`, because only the client saw a typo. The *result* —
where they came in a field — comes from `Race.end()`, because only the server saw the whole field,
and there is nowhere in a session row to put a place and a field size. `race_results` is that
table: one row per racer per race, carrying the place, the field size, the time, the progress and
the animal they raced as. The animal is stored rather than derived, because `racerIdentity` walks
past one already on the track and so cannot be asked again afterwards. Anonymous racers get no row,
on the same terms typing sessions leave them out.

`Race` does not write it: `results()` computes the rows and `RaceOptions.onResults` hands them
over, wired in `socket.mts` to `saveRaceResults`. **That is a callback rather than a query import
for the reason `onEnd` is one, plus a measured one** — importing `queries/race.mts` into `Race.mts`
put a connection pool in the module graph of `Race.test.mts`, and the suite went from 3.5 s to
75 s. A `import type` from that module is fine; a value import is not.

**`/race/laps` is the history, and it is off the menu for now** — reachable by url and by nothing
else, which is what took race's submenu with it. It was placeholder markup listing rooms to join,
from when a race was something picked off a list. Its loader reads `getLaps` and it is behind an
account like `/statistic` — same shape, a `null` loader answer and a sign-in page in place of the
rows, at 200 rather than as a redirect. It stays because it is the only reader of `race_results`:
without it that table, `saveRaceResults`, `getLaps` and `onResults` are all a write into nowhere.

**It sits outside `routes/race/layout.tsx`, url notwithstanding, and that is the point of the
layout being the socket rather than the section.** Under it, a page of rows out of postgres
opened a `/races` connection, asked whether the visitor was in a race and drew a loader until
the handshake answered — so the page was a spinner in the server markup and joined the racing
namespace to read its own history. `app/routes.ts` is a flat table of urls, so taking it out of
the layout costs nothing but its own `meta`, which it now has.
Two things are worth fixing before it earns a link back — a lap's **time** is only comparable
within one text, where a **speed** (which `cpm` will work out from the time and the text's length)
is comparable across all of them; and a first place out of a field of one is not a ranking, so a
lap should say how many lanes it was won from the way the result screen does.

`end()` also calls `setRace(null)`, because a finished race is not one to be sent back into —
while the store still said it was, `routes/race/layout.tsx` redirected the visitor back to it
from anywhere under `/race`, which is what a rematch would have run into. All three ways into a
race go through `app/routes/race/useQuickStart.ts` — the mode's page asking on arrival, its
**Try again** after a refusal, and **Race again** after the flag. A rematch is not a different
request, and a second copy of the refusal handling is how the two would come to disagree about
what a refusal looks like.

Unfinished here: `'endend'` is the literal status string used throughout (a typo, but
load-bearing — don't rename it in isolation); and **races live in memory**, so a restart takes any
race in progress with it and the mode cannot span two processes — which is the one thing left, and
the one `store.mts` exists to make a change to a single module. The mode's
debug `console.log`s are gone; output goes through `server/utils/log.mts` now, and the only two
`console` calls left in `server/**` are the pool's error handler (with its `eslint-disable`) and
the seed script, which is a CLI.

The sockets are the one part of `server/**` that stays on **node's** side of the vite split, and
`index.mts` imports them rather than `app.mts`: they attach to the http server, which exists once
and only in the bootstrap. That is also why `server/database.mts` caches its pool on `globalThis`
— the sockets reach `auth.mts` and through it the pool, from the other graph.

**A race has no url of its own, and the mode is the single `/race`.** The id was a segment for a
while — `/race/race-<id>` in v5, then an ordinary `:raceId` — and it bought nothing the store
does not have: `race.active` is what the page renders, and a reload finds the visitor's race by
asking `get active race` rather than by reading the address bar. What the segment *did* buy was a
hole. `get race` called `addRacer` on anybody it did not recognise, a branch the legitimate path
never reaches — `quick start` has already added them by the time the id comes back — so its only
live effect was that a shared link put a stranger into a race at any status, three quarters run
or already over. `get race` now reads a race the caller is in and refuses otherwise; putting
somebody in one is `quick start`'s job alone.

Three things went with the segment: the layout's `<Navigate>` (there is nothing to redirect to),
the loader's length check and its `ErrorBoundary` (an unknown `/race/…` is the catch-all's now),
and `useQuickStart`'s `navigate` — putting the id in the store *is* the navigation.

**`end()` no longer clears the race, and that reversed with the url.** It called `setRace(null)`
because the layout redirected anybody with a race back into it; with no redirect, clearing it
would send the page off to ask for another race over the top of the result the visitor is
reading. The finished race stays the active one until **Race again** replaces it, and the next
mount of the layout finds none — `findByParticipant` ignores a finished race.

**A reload finds the result again, and `findFinishedByParticipant` is the whole of how.** The id
is in the store and a reload does not keep it, so the browser has to be told it a second time —
and `get active race` is where, because a race that has reached the flag is still the race the
mode is showing until **Race again** replaces it. It is a second lookup rather than a loosening of
the first: `findByParticipant` guards every way *into* a race and has to keep ignoring a finished
one, or a rematch would be refused for a minute. Nothing else changed — `get race` already
answered for a finished race, because it finds a racer by participant rather than by socket, and
`RESULTS_GRACE` already kept the race findable by id for exactly this. A finished race is
deliberately not put back under the new socket: `setSocket` binds `type` and a `disconnect` that
drops a racer, and `dropRacer` now returns outright on a finished race — it used to mark the lane
*left*, which is what a visitor who walked out of a result and came back would then read on their
own row.

The window is `RESULTS_GRACE` and it answers **every** arrival at the mode, not only a reload: for
a minute after the flag, somebody coming back from another page reads their last result instead of
being put into a new race. That is the cost, and it is why the number is a minute — the result
screen leads with **Race again**, so the way on is one press, but a longer window would start
reading as the mode having stopped. What is genuinely lost past it is the whole result, which is
honest: the race is gone from memory by then.

## Language data

`constants/languages/<lang>/` holds the keyboard layouts and — english only —
`learnWords.json`, the learn mode's vocabulary. `constants/languages/index.ts` aggregates those
into `languages` (the word lists) and `keyboards` (layouts tagged with their language), and the
russian entry in `languages` carries nothing but its name. That is the honest shape rather than
an omission: a language with no word list has nothing to build a lesson from, which is what
makes Learn english-only for now.

**Two scraped corpora sat beside them and both are deleted, along with the scraper.**
`syllables.json` (frequency maps for lengths 2/3/4) was the syllable mode's material and went
unread when that mode became Learn, which types real words; `nouns.json` went when the practice
catalogue's word drills did — see [Practice mode](#practice-mode) for what a line of its keys
actually looked like. Dropping them from the aggregation took ~470 kB and ~170 kB of literal keys
out of the client bundle; deleting the four files took 657 kB out of the repository. **Nothing
ever read the frequency in either of them** — the drills took the keys alone, and the
flying-words game before them cloned the map per game to delete each key it drew, so that a word
was never thrown twice. The learn mode's list is a flat array with no counts at all: a word's
weight there comes from the visitor's mastery, not from how common the word is.

`utils/parser.mts` (`npm run parser`) is what wrote them — `Special:Random` off en/ru Wikipedia
for ten minutes, keeping syllables seen >2 times and nouns >3 — and it is gone with them, which
takes `cheerio`, its only consumer, out of `package.json`. **What made that a deletion rather
than a file left on disk is that it was never a command you could rely on**: it sent no
`User-Agent` and did not back off, which earned a `429` with a `Retry-After` of ~17 minutes
inside half a minute of testing, and it only wrote on the success path, so a run that failed
throughout wrote nothing. `racesTexts.json` and `server/getSyllables.js` — an older,
syllable-only copy writing to a stale path — went before it. Adding a language now means a
layout and, for Learn, a word list, and neither of those is scraped.

`constants/languages/types.ts` is otherwise types-only, and carries one value for a reason:
**`LANGUAGE_NAMES`, with `LanguageName` derived from it** — `server/seed/catalogue.mts` walks the
list to build the catalogue in each language, and a second copy of the union written out by hand
is one that can disagree with the type. It carried an `isLanguageName` guard beside it for as
long as the race socket took a language from a client; a race picks its own now, and the guard
went with the argument rather than being kept for a caller that might turn up.

**If a large json is ever imported into `LanguageCorpus`, assert it at the import rather than
leaving it to `satisfies` on the object literal.** Checking 150 kB of literal keys inside the
larger literal took `tsc --noEmit` from 3.6 seconds to 83, and an assertion is the same
guarantee in the same one place for free.

## Known issues

- **Secrets that were committed, and are still in git history.** `server/config/default.cjs` no
  longer carries any: the three OAuth values read `MAIL_CLIENT_ID` / `MAIL_CLIENT_SECRET` /
  `MAIL_REFRESH_TOKEN` from the environment like the database credentials and
  `BETTER_AUTH_SECRET`, and `secretKey: 'white cat'` is deleted along with the JWT pair it
  signed. But the old values are in the history and must be treated as burnt — whoever wires
  mail up again has to **issue a new client** rather than recover them. Only the address stays,
  which is not a secret.
- **Mail cannot be sent locally** while those variables are unset, which is the normal state.
  What the callbacks do with it *can* be checked — stub `transporter.sendMail` in-process — but
  only in the same process, which a test driving a separate server over HTTP is not.
- **The site is closed to crawlers, deliberately** — it isn't finished, and `allowIndexing`
  is `false` everywhere. Don't flip it without asking. The metadata behind it is ready:
  per-route titles, descriptions, canonical and OG tags all exist, and so does `/privacy`.
  What is still missing before opening is a `sitemap.xml`, an `og:image`, and **a name and a
  postal address on `/privacy`** — GDPR wants the controller identified, and an email address
  is not that. It is deliberately not invented in the markup; whoever opens the site puts
  their own there.
- `task.js` at the repo root is an unrelated algorithm scratch file (XOR-indexed sequence
  queries). Not part of the app; safe to ignore.
- `components/NavLink.tsx`, `components/sections.tsx` and `components/useTypingLoop.ts` sit
  directly in `app/components/` rather than in a directory of their own — the
  one-directory-per-component rule isn't universal for a leaf helper with no stylesheet.
- **The multiplayer race lives in memory, and that is the last thing about it that is unfinished.**
  Races are a module-level array behind `store.mts`, so a restart takes any race in progress with
  it and the mode cannot span two processes. Closing it is a redis-backed `store.mts` and nothing
  else — which is what that module is for. Everything the mode used to be missing it now has: it
  no longer traps you (finishing one used to make every later race unreachable), it runs for one
  visitor rather than waiting on a second, it ends in a result screen, and both halves of a
  finished race are written down.
- **better-auth is constructed twice**, once per module graph — the sockets reach `auth.mts`
  through node, `app.mts` reaches it through vite. Both instances work: the config is stateless
  and the sessions are rows, so this costs a second construction and nothing else. It is why
  `database.mts` caches the pool on `globalThis` rather than leaving the same thing to happen to
  it. Closes only by moving the sockets onto vite's side of the split, which they cannot be —
  they need the http server, which exists once and only in the bootstrap. Treat as permanent.
