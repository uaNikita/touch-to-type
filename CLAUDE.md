# CLAUDE.md

Guidance for working in this repository.

## Seven chapters live beside this file

**What is in here applies to any edit. Seven chapters that don't are skills in
`.claude/skills/`**, so that a session loads the one it needs rather than all seven. Each keeps
its `##` heading here as a pointer: a paragraph naming the skill, then the handful of its rules
the rest of this file leans on.

| skill | read it before touching |
|---|---|
| `typing-loop` | `TypingSurface`, `useTypingLoop`, a mode's `onType`, `main.sessionStatistic`, keystroke timing |
| `learn-and-practice` | `routes/home/`, `routes/practice/`, `constants/learn.ts`, `constants/metrics.ts`, `constants/texts.ts`, the seed |
| `race-mode` | `routes/race/`, `controllers/modes/race/`, `constants/race.ts`, `race_results` |
| `statistic-page` | `routes/statistic/`, a chart, a chart colour, `queries/statistic.mts` |
| `visitor-settings` | `routes/settings/`, a settings group, `ContextualSettings`, the caret, `keySound.ts` |
| `styling` | any SCSS, or reaching for a colour, a size or a face |
| `server` | anything under `server/`, or a route loader that imports from it |

Three more skills are not chapters of this file and are listed for the Skill tool rather than
here: `commit-messages`, `code-comments`, and `help-copy` — which owns the voice of anything a
visitor reads, and how `/help` and `/privacy` are built.

**The pointer is the safety net, so keep it honest.** A skill's body only loads if a session
opens it — a rule another section of this file cites has to stay in the pointer, and a pointer
that paraphrases its chapter has to keep meaning what the chapter means. When a pointer and its
skill disagree, say so rather than guessing; one of the two is stale.

## What this is

`touch-to-type` — a touch-typing tutor. Isomorphic (server-rendered + hydrated) React 19 +
zustand app on **react-router 8 in framework mode**, with an Express/PostgreSQL backend and a
Socket.IO multiplayer "Race" mode. Supports English
(QWERTY, Dvorak, Colemak), Russian (ЙЦУКЕН, its Mac variant, typewriter) and German (QWERTZ)
keyboard layouts, and its interface speaks the same three languages.

~15k lines of code (plus ~3k of scss), and **twelve test files**. None renders a component, and
only `Race.test.mts` reaches server code. What each guards, and why that needs a test:

- `store/index.test.ts` — the store's actions, which SSR never reaches and only the browser
  otherwise runs.
- `constants/learn.test.ts` — Learn's progression rules, which the browser and the server both
  run and so must not disagree about.
- `constants/metrics.test.ts` — what a finished run is reported as, which must mean the same in
  Learn and Practice; and the accuracy inside it, which Race reaches by a second road and must
  arrive at the same value.
- `app/routes/statistic/rows.test.ts` — the chart arithmetic, which must agree with what
  postgres answers, and the filter's two directions, which must agree with each other; and the
  practice calendar's days, which are the visitor's local ones and so the zone's to get wrong.
- `constants/race.test.ts` — a racer's identity (no two on one track are the same animal) and
  the ranking, which the result screen and a saved result must read the same way; and that every
  animal has its five drawings in `public/animals/`.
- `app/routes/race/Lanes/Runner/gait.test.ts` — when a racer's animal tires, recovers and stands
  still. It is all timing, and the way it goes wrong is a drawing that flips back and forth, which
  no screenshot shows.
- `server/controllers/modes/race/Race.test.mts` — the race lifecycle, where a failure is a race
  that hangs rather than a wrong value; the only one about *timers*. It also pins who a finished
  race is written down for, and the lobby's two clocks (the `race-mode` skill has the rules).
- `utils/anonymousState.test.ts` — the ways the anonymous cookie can be bad, down to a branch
  of the wrong shape, which the server and the browser both read and must answer alike.
- `utils/locale.test.ts` — putting a path in a locale and taking it back out, which a link does
  in the browser and a redirect on the server, and which drops a visitor into english if either
  side gets it wrong.
- `constants/i18n/index.test.ts` — that every locale says everything english says, in every
  plural form its language has and with the same values in it, which nothing else notices until
  a visitor reads a key name where a word should be.
- `constants/palettes.test.ts` — that every palette a visitor can pick is in the stylesheet and
  reads: it compiles `_tokens.scss` and holds each, ours included, to the contrast the text and
  the accent need. A colour too faint is otherwise something nobody notices except the visitor
  squinting at it. It runs in node rather than jsdom, since sass-embedded starts a process.
- `constants/avatars.test.ts` — that the table of avatars and `public/avatars/` hold the same
  ids. An id with no picture is a broken image in the header of everybody wearing it, which
  nothing else notices.

Nothing else is covered: no component renders, no route, no live socket. **`npm run smoke`
(`scripts/smoke.mts`) is the one thing that sees those together**: it types a lesson, a passage
and two races into the built app in a real browser, and each of its steps is something that broke
once with every test green. It is short on purpose — add to it what a test cannot reach and has
already gone wrong. Verification outside them is still manual — run the app, or at minimum
`npm run lint`.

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
with `--immutable`, then lint, typecheck, test, `react-router build` and the browser check over
what it built — and on master, once
those pass, it builds the production image and publishes it to ghcr.io, which is the only place
the server gets it from (see [Deployment](#deployment)). Two things it does that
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

Only the browser check needs a database, and the job brings an empty postgres for it, which the
migrations and the seed fill on the way. Both test projects are pure, and neither the typecheck
nor either vite build evaluates a module that connects to one.

**`readme.md` is the other document, and the split is intentional**: it owns getting started —
prerequisites, a docker one-liner for postgres, the command table, and a symptom → cause table
for the failures that look like nothing. This file owns architecture and conventions, and says
*why*. When a fact belongs to both (the port, `PGPASSWORD`, the two `SERVE_BUILD`/`NODE_ENV`
switches), readme states it and this file explains it — check both when one changes.

## Commands

**The scripts are `package.json`'s, and `readme.md`'s command table is where they are written
out.** What follows here is only what needs a reason rather than a description; a second copy of that
table would drift.

**No build step in development.** A fresh clone runs on `yarn install` then `npm start` —
`build/` is not involved. Vite is created in middleware mode inside `server/index.mts`, serves
the client modules, and loads `server/app.mts` — the express app, and the entry of the ssr
build — through `ssrLoadModule` on every request, so an edit to any component *or to the app
itself* shows up on the next reload with no restart and no rebuild.

**There is no `--watch` on it, on purpose.** Vite picks up every edit on its side by itself; a
watcher only buys the socket.io half — restart by hand, it is the rarer edit. A restart landing
while the process is still starting closes the port again, once for twenty-four minutes with no
cause found. If you put one back, scope it with `--watch-path=./server`: bare `--watch` follows
`node_modules`, where vite's dep optimizer writes, so every restart triggers the next.
`SERVE_BUILD=1` never constructs vite and survives bare `--watch`.

**`npm start` carries `--conditions development`, and without it every page is a 500.**
`react-router`'s package exports name a `development` condition, vite's dev server resolves it,
and node resolves `default` — so `server/app.mts`, which node's own resolution reaches, would
build its `RouterContextProvider` from a *different copy of the library* than the request
handler checks it against. The error says only *"Invalid `context` value provided to
`handleRequest`"*, which points nowhere near the cause. `NODE_ENV=development` rides along with
it for the same reason vite wants it.

**Two switches that look like one.** `SERVE_BUILD=1` makes the server use `build/` — the built
`build/server/index.js` plus `express.static('build/client')` — instead of Vite. `NODE_ENV`
separately drives which file the `config` package reads. The production image sets
`NODE_ENV=production`, which implies `SERVE_BUILD`; locally you want `SERVE_BUILD` alone, because
`production.cjs` expects the env vars `compose.yaml` hands the container and dies without them.
That is what `start-prod` does.

**PostgreSQL must be running on `localhost:5432`, db `ttt`** — see
`server/config/default.cjs`.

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
`@esbuild-kit/core-utils/esbuild` → `^0.25.4` takes GHSA-67mh-4wv8-2f99 (esbuild `<=0.24.2`:
any website can read a response out of its dev server) off the tree. It comes through
drizzle-kit's dead `@esbuild-kit/esm-loader` dependency — installed, never loaded — which the
current drizzle-kit (0.31.11) still carries. The pin also removes a whole 0.18 esbuild copy.
Drop it when drizzle-kit drops that dependency; check with `yarn npm audit --recursive`, whose
two `@esbuild-kit` lines are deprecation notices, not vulnerabilities.

**vite 8 still asks for `sass-embedded` ^1 and gets 2**, which yarn reports on every install.
vite calls only the modern api, which 2.0 kept; the one change in the compiled css is
`var(--tt-text-md) / 1.6` in a `font` shorthand, where 2.0 keeps `/` as a separator rather
than dividing by it. The range is stale metadata — don't pin sass back to quiet it.

`engines` asks for **Node ≥ 24.15**, and every part of that is load-bearing: nothing polyfills
`fetch` any more; eslint 10 refuses to run below `^20.19 || ^22.13 || >=24`; **type
stripping runs `.ts` directly, unflagged and without a warning**, which is what lets
`server/**` be typescript at all — it is the one part of the tree no bundler touches; and
jsdom 31, the `browser` test project's environment, wants `^24.15`, which sets the floor. In
production the version is the Dockerfile's `node:24-slim` rather than this field, so the two
move together.

Node runs `server/index.mts` with no transpile in front of it — `npm start` and the Dockerfile's
`CMD` both point at that file. What it loads from there differs: vite's module graph in development,
`build/server/index.js` under `SERVE_BUILD`.

**`package.json` says `"type": "module"` and the whole tree is ESM.** The only `require` left
is the one in `server/config.mts`, and the only CommonJS files anywhere are the two the `config`
package loads by name. See the extension table under [TypeScript](#typescript) for what each
extension is doing.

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
`<Links />` and `<Scripts />` emit the stylesheet, modulepreload and module tags. In development
the same components emit source urls instead, plus react-router's own hmr runtime.

`build/server/index.js` is only loaded when `SERVE_BUILD` is set, and `server/index.mts` is
the one file that needs it — through `await import(bundlePath)` with the path in a *variable*,
for the reason the comment there gives.

**`import.meta.dirname` is the bundle's directory, not the source's, in most of `server/**`.**
Anything the ssr build reaches is bundled into `build/server/assets/`, so a path resolved from the module's own
directory points at the bundle rather than at the source tree. Two places read files that way
and both now resolve from `process.cwd()` instead: `server/config.mts` finding
`server/config/`, and `server/email-templates/index.mts` reading its templates. Every way
the process starts runs from the project root — `npm start`, `start-prod`, the image (whose
`WORKDIR` is the root), drizzle-kit — so cwd is the reliable anchor. `server/index.mts` still uses
`import.meta.dirname` and is right to: node runs that one itself.

`import.meta.env.SSR` is what tells a render from the browser, in the two isomorphic guards in
`store/slices/`. Use it rather than defining a global per vite environment, which also has to be
declared for tsc, eslint and vitest.

**There is no `global` → `globalThis` define, and don't add one back without checking the bundle
for an unguarded read first.** Every `global` left in the bundle is a
`typeof global === 'object' && global` guard, which is safe without one.

`react-day-picker` is the one entry in the ssr environment's `resolve.noExternal`. It ships
ESM and CommonJS side by side, and an externalized dep is reached through the CommonJS half,
whose named exports Vite cannot see — `import { DayPicker }` then fails at request time with
a 500. Bundling it into the SSR graph picks the ESM half instead, at the cost of ~135 kB in
the server bundle. Its own dependencies (`date-fns`, `@date-fns/tz`) stay external.

**lodash is `lodash-es`, imported as `import * as _ from 'lodash-es'`**, so the bundler keeps the
functions the tree calls and drops the rest. `lodash` itself is one CommonJS block that ships
whole: it was 42 kB of the chunk every page loads. Don't add it back, and don't hand `_` around
as a value, which would keep the whole namespace.

### Routes and types

`react-router.config.ts` sets `appDirectory: 'app'`, and `app/` holds `root.tsx`, `routes.ts`,
the two entries, and the two directories the tree is split into. `routes/` is where a page
*lives* — not a re-export pointing at one somewhere else — and its directories are named after
the urls they answer, so `app/routes.ts` and the tree beside it say the same thing twice on
purpose. One filename in there is not a url segment: `layout.tsx`, a component around its
children, which `layout()` adds without a path — a section's submenu and the pages it frames are
both that. A param directory would be written `$raceId`, react-router's own spelling, though
nothing resolves it by convention and there is none left in the tree — `app/routes.ts` names
every file explicitly.

**A route's own parts may not be called `Index`.** Such a directory sits beside its parent's own
`index.tsx`, Windows resolves `./Index` to that file instead, and the route then imports itself
and answers 500. Nothing catches it but a request, since both Vite builds succeed.

**`appDirectory` may not be `'.'` again, and that is the expensive kind of load-bearing.**
react-router watches `[root, appDirectory]`, and its ignore rule keeps any path whose directory
sits under `appDirectory` — so with the repo root as the app directory nothing is ignored at all,
`node_modules` and `build/` included. Two things follow: the startup walk takes tens of seconds,
and every file vite's dep optimizer writes counts as an app file appearing, which reloads the
config and invalidates the ssr module graph *mid-render*. `react-router.config.ts` carries the
measurements. The built server was never affected — it constructs no watcher.

Components live beside the routes in `app/components/`, reached through the one alias that
points into `app/`. **A component may not import a route module**, which is what the one thin
route module left in the tree is for: `routes/not-found` owns the status and hands the drawing to
`components/NotFound`, because `components/NotFound/boundary.tsx` renders it as well. Every other
page is written where it is answered.

**The five pages outside the header are one screen, and `components/AuthPage` is it** — a
kicker, a heading and half a paragraph on the left; a hairline; the form on the right. The four
under `/authorization` and `/verify` differ only in what fills its `label` · `title` · `intro` ·
`nav` slots, which is why the section's layout is `meta` and an `<Outlet />`. The `styling` skill
carries the rest.

**Every page carries a `<main>` and exactly one `<h1>`.** `routes/layout.tsx` wraps its
`<Outlet />` in one, which covers everything under the header; the five pages outside it get
theirs from `components/AuthPage`, because `/verify` is the same screen from outside
`routes/authorization` altogether. `.layout > main` in `_layout.scss` passes the column flex
through, since the pages were written as direct children of it. The heading rule is why
`ModeHead` draws the mode's name as an `<h1>` rather than a `<span>`, and why `/statistic` has
one over its filters. The one page that has two in its markup is one that needs typing, which
carries the phone's notice beside it (below) — and only one of the two is ever drawn.

**A phone is shown a notice in place of every page that needs typing.** Nothing can be typed on
one: the typing surface is a box rather than a field, so no on-screen keyboard comes up.
`static/styles/_keyboardless.scss` is the one query for a screen with nothing to type on — no
mouse or trackpad anywhere, or a narrow screen that cannot hover, which keeps a narrow window on a
computer out of it — and `@include keyboardless` is how a stylesheet reaches it. **The swap is
css rather than react**, because the server cannot tell a phone from a computer and the first
paint has to be right: `routes/layout.tsx` renders `components/KeyboardNeeded` beside the
`<Outlet />` and puts `keyboard-only` on the `<main>`, and `_layout.scss` hides one of the two.
**A page that reads well anywhere opts out** with `export const handle = readable` — `/help`,
`/guide`, `/privacy` and the 404 do, and reflow at `47.99rem`; the five auth pages are outside the
layout and fit a phone on their own, since the links in the mail land on two of them. On a phone
the header is the logo alone. **Hidden is not stopped**: a page still renders and runs its
effects, so anything one does on arrival that a phone must not — `/race` asking for a race — checks
`isKeyboardless()`, which holds the same query for the browser and has to stay equal to the
stylesheet's.

**A page that wants an error boundary of its own exports one**: `routes/practice` does, so a
failed request for the next passage stops at the mode rather than taking the header down with it
at the root.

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

`resolve.tsconfigPaths` is vite 8's own option, so `vite-tsconfig-paths` is not needed. It is
**not** a `resolve.alias`, which would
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

## Deployment

**`compose.yaml` is the whole deployment, on one server**: postgres, a one-off `migrate`, the app,
a daily `pg_dump` and Caddy in front. `readme.md` has the commands; what follows is why it is shaped that way. It is
on Hetzner today, and nothing in those files knows it — the host is a VPS with Docker and nothing
more, so moving is a `git clone` somewhere else.

- **One server because the mode is one process.** Races live in memory and Socket.IO holds a
  socket per racer, so a second replica would split the lobby in two. That is also why nothing
  serverless can host it. The redis-backed `store.mts` under [Known issues](#known-issues) is
  what would lift it.
- **`server/migrate.mts` rather than `npm run db-migrate`**, because drizzle-kit is a
  devDependency and the image carries none. drizzle-orm's own migrator reads the same folder
  and keeps the same journal table, so a database migrated by either is current for the other.
- **The `migrate` service runs the seed after the migrations, on every deploy.** A language's
  texts are rows rather than schema, so a migration cannot bring them, and a step done by hand once
  per language is one nobody remembers. The seed adds what the table lacks and removes what the
  catalogue no longer has, so running it every time costs a query.
- **The image carries the source as well as the bundle.** Node runs `server/index.mts` itself,
  and the sockets, the migrator and the seed are all on node's side of the split. `node_modules`
  is copied before the source so a code-only deploy reuses that layer.
- **The image runs `react-router build` alone**, not `npm run build` — see
  [ESLint](#eslint) for what guards a deploy instead.
- **CI builds the image and the server only pulls it.** The `image` job in
  `.github/workflows/ci.yml` runs on master after the checks pass and publishes
  `ghcr.io/uanikita/touch-to-type`, tagged `latest` and with the commit's sha; `compose.yaml`
  names that image and has no `build:` at all. The reason is memory, measured: the build peaks
  around 0.8 GB, the running site — app, postgres, Caddy — is about 125 MB idle, and the server
  is sized for the second. Building in place needed a box twice the size for a few minutes a
  week. The package is public, so the server pulls without a login; `IMAGE_TAG=<sha>` in front
  of `docker compose up -d` is the rollback. Every service's log is capped in `compose.yaml`,
  since docker's default keeps all of it on a 20 GB disk.
- **`TRUSTED_PROXIES` names Caddy by a fixed subnet**, which is the only reason `compose.yaml`
  declares its network. Caddy discards an `X-Forwarded-For` a client sends, so the chain the
  app sees cannot be spoofed.
- **Monitoring is `/health` asked from outside, plus a mail per hour of server errors.**
  Outside, because a server cannot report its own death; from a scheduled GitHub workflow
  (`uptime.yml`), because that needs no account anywhere and knows nothing of the host. The
  endpoint queries postgres because nothing else on a first visit does — an anonymous home page
  renders over a dead database. `server/alerts.mts` watches the status a response *finished*
  with rather than the errors thrown, because a loader's error never reaches `errors.mts`.
  **What breaks in a visitor's browser is mailed the same way** — a script that throws, sent by
  `app/entry.client.tsx`, and whatever the content security policy refused, sent by the browser
  itself — through `server/reports.mts`, each the same report once a day at most, and a
  hydration failure an extension's elements caused not at all.
  `readme.md` has the two variables.
- **Mail goes out on 587.** Cloud hosts block outgoing 25 and 465 against spam, Hetzner among
  them; `server/utils/transporter.mts` says so beside the port.
- **`/privacy` names the host**, beside Gmail and Cloudflare — the mail to the contact address
  passes through Cloudflare's Email Routing, and with `CLOUDFLARE_ANALYTICS_TOKEN` set its Web
  Analytics beacon is on every page, which `/privacy` then describes. Moving is a sentence to
  change there.

## Head metadata and the app's name

**Head metadata has no library and needs no trick.** `app/root.tsx` renders the whole document,
`<Meta />` and `<Links />` sit in its `<head>`, and every route module exports a `meta` function.

`constants/meta.ts` is the tag builder: the copy is a title and a
description per section under `meta.pages` in the message files, and `pageMeta(args, 'x')` turns
one into the nine or eighteen tags every page carries, in the language the pathname is in. **A route that exports no `meta` inherits its closest ancestor's** —
`/authorization/sign-out` says nothing of its own and gets its section's.

**`site` in `constants/site.ts` is the app's name — Touch to Type — and the only place it is
written down for anything the browser draws**: the titles, and the wordmark in
`components/Logo`, which renders `{site}` rather than a literal. `touch-to-type` in
`package.json` is left alone on purpose: an npm name is lowercase-kebab and nobody reads it.

Two copies are left and each is a boundary rather than an oversight. The **mail chrome** takes it
as data: `server/email-templates/index.mts` imports `site` — by a *relative* path, since node
loads that half of `server/**` itself, which is also why it is a module of its own rather than a
line in `meta.ts`, whose import of the message files goes through an alias — and hands it to `layout.{html,txt}` as `<%= site %>`,
beside the theme it already passes the same way. The **`from` name** in
`server/config/default.cjs` is a literal, because the `config` package `require()`s that file as
CommonJS and it can import nothing of ours. The gmail address and `touchtotype.com` in
`components/Email` are addresses, not the name, and do not follow it.

Two kinds of head content, and the split is what it always was:

| what | where | why |
|---|---|---|
| `charset`, `viewport`, the icons, `data-theme` and the two palettes on `<html>` | `app/root.tsx`'s `Layout` | never varies by route |
| `title`, `description`, `og:*`, `twitter:card`, `canonical`, the `hreflang` alternates, and on the home page the site's identity as JSON-LD | `pageMeta` | per route, and must follow client-side navigation |

`canonical` and `og:url` are absolute, so `pageMeta` needs the public origin, and it reads it
out of the **root loader's data** through `matches[0]` — `publicUrl` is a deployment fact, and
that is how it reaches a function that also runs in the browser. It is empty when `PUBLIC_URL`
is unset in production, and then both tags are left out rather than emitted with an `undefined`
origin. **`og:image` rides on the same condition**, since it has to be absolute too, and so does
`twitter:card`'s `summary_large_image`, which without a picture draws an empty frame. The picture
is `public/og-<locale>.png`, one per language, and **it is drawn from `scripts/og-image.html`** —
a page in the site's own face and light-theme tokens, rendered to png by `scripts/screenshot.mts`
with the command written at its top. The icons are the same arrangement, out of
`scripts/icon.html`. Change the card there and re-render; never edit the png. A new language
is a card too, or its links unfurl into a 404.

**A page has one address.** The router matches regardless of case and of a trailing slash, so
`server/app.mts` answers a path with either by a 301 to its lowercase, slashless spelling — the
only one a `canonical` then ever names.

**A route-by-route check is the only thing that catches an SSR regression**, since nothing
renders in the test suite. Worth scripting each time: walk every url and record its status, its
`<title>`, whether anything hoistable leaked inside `#root`, and the `X-Robots-Tag` — then diff
that before and after. Include `/race/nope`, `/practice/next?language=english` and an unknown
path, and run it against **both** `SERVE_BUILD=1` and the dev server: the two load different
module graphs and have diverged before.

## SSR + state hydration flow

This is the least obvious part of the codebase. **The store is the root route's loader data**,
and the chain that gets it there has three links:

1. `getLoadContext` in `server/app.mts` puts a *thunk* into the router context under the
   `preloadedState` key from `server/loadContext.mts`. A thunk because that function runs for
   every request — including the data request a client-side navigation makes — while only the
   root loader wants this, and building it costs a session lookup, the account's settings and
   a generated lesson.
2. `hydrateStore(req, res)` (`server/hydrateStore.mts`) is what the thunk calls:
   - reads cookies `tt_anonymous_id` and `tt_anonymous_state`, and asks `getSessionUser` for the
     better-auth session behind the request's own headers. There is no auth cookie of ours —
     the session cookie is better-auth's, and httpOnly;
   - builds initial state with `mergeState` (`utils/index.ts`), merging `defaults` ←
     the page's language's layout (`DEFAULT_KEYBOARD` in `utils/locale.ts`, so a first visit to
     `/ru` opens on the russian board and course) ←
     `tt_anonymous_state` (LZString-compressed JSON of anonymous user state, *without* the letter
     scores — see below). Arrays replace
     rather than merge. The leading `{}` in `objectsToMerge` is what keeps the store from
     *being* `defaults` when nothing overrides it. **The cookie is read through `decode` in
     `utils/anonymousState.ts`, and so is the browser's own read** — a value that arrives from
     outside, that a visitor can edit and an old version of the app could have written, must
     mean one thing on both sides: LZString answers `null` for a string it did not write, and
     `JSON.parse(null)` is `null` rather than a throw, so an unguarded read silently keeps
     nothing. Below the top level, a value is kept only where it has the type `defaults` has at
     the same path — a string where an object should be would otherwise answer 500 on every page.
     `utils/anonymousState.test.ts` pins each way it can be bad;
   - with a session → `setData(await hydrationPayload(authUser))`, the same payload
     `GET /api/user` answers with, built from the database rather than fetched. Otherwise mints
     an anonymous token and sets `tt_anonymous_id` — through `res.cookie`, which is exactly the
     kind of server-generated value `getLoadContext` exists to pass along;
   - `init(store)` (`store/bootstrap.ts`) — loads keys for the active keyboard and
     generates the learn mode's first lesson;
   - `serialize(store)` — the six data slices, without the actions.
3. `app/root.tsx` builds the store the tree actually uses with
   `useState(() => createAppStore(loaderData.state))`, and renders `StoreContext` around the
   tree with it — react 19 renders a context itself, so there is no provider component. The same
   component runs on the server and in the browser, so there is one code path and nothing to
   hand over.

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

Keep state JSON-round-trippable — no Sets, Maps, dates or class instances, so that nothing has to
be repaired on arrival.

`useSelector` is zustand's `useStoreWithEqualityFn` from **`zustand/traditional`**, for the
`shallow` equality function alone — the comment over it in `store/react.tsx` says why
`zustand/react`'s `useStore` will not do.

**What makes it safe is `createAppStore` seeding the state through the initializer rather than
setting it afterwards.** `useSyncExternalStore` is handed `getInitialState` as the *server*
snapshot, and that is frozen at the moment the store was built — so the preloaded state has to
already be in it by then, which is exactly what `root.tsx` does out of the root loader's data.
Get that wrong and every selector reads an empty store — a page renders a loader, or throws on
reading a field of `null` and answers 500. The markup is otherwise identical, so only a
route-by-route check catches it. **Nothing may write to the store during a
render.**

Anonymous users persist state in the browser (`utils/anonymousState.ts`); authenticated users
persist to postgres. `processAction(saveToClient, saveToServer)` in `store/slices/main.ts` is the
fork — use it for anything persisted.

**`constants/cookies.ts` is the only place either cookie's name or attributes are written down**,
because five call sites use them across both halves of the vite split — `hydrateStore.mts`
through express, `store/slices/fetch.ts` and `utils/anonymousState.ts` through js-cookie,
`store/bootstrap.ts` minting a fresh id on a sign-out, and the race socket reading one of them.
**A sign-out mints an id rather than leaving none**: only a document request mints one
otherwise, and until then the race socket refused the visitor and `/race` sat on its loader. A name that disagreed between two of them would be a cookie
silently shadowing itself, and an attribute that did would be the same. Both carry a year's
expiry, which is not cosmetic: as session cookies, quitting the browser would throw away an
anonymous visitor's settings and every learn level they had earned. `secure` is decided per
side — the real protocol in the browser, `req.secure` on the server — rather than from config,
so an http deployment can never be handed a cookie the browser refuses to store. That is also
why `app.mts` sets `trust proxy`: without it `req.secure` reports the hop, not the visitor.

**An anonymous visitor's state is in two places, split by what a render needs.** The cookie
carries the settings, each course's `level` and `finished`, and the advice's count `learn.tip` —
a few hundred bytes however many languages there are. The letter scores are in local storage
under `tt_anonymous_letters` (`LETTERS`), because they grow with every course: three finished
courses were ~4.3 kB compressed, past the ~4 kB a browser will store. `set` splits the state and
`get` joins it, so nothing outside the module knows there are two, and the stored letters go
through `decode`'s checks as the cookie's do.

What it costs is the render, which cannot read local storage. **The server deals an anonymous
visitor's first lesson without the scores**, and `restoreLetters` (`store/bootstrap.ts`) puts
them in the store from `app/root.tsx`'s effect once the page has hydrated — not before, since the
first render must be the server's markup. So the caps take their colours a moment after load, the
first lesson is not weighted towards weak letters, and the exam is never the first lesson; from
the second on, all of it is as before. **It puts back the scores and never the level**: read under
changed rules they can open a letter, and raised then the letter's card came up as the page
loaded and no lesson was built around it — so the letter waits for the next lesson to end, which
is how a letter opens. **`learn.tip` is in the cookie for exactly this reason**:
`tipFor` guesses it from the scores, and without them every sitting opened on the first piece of
advice and moved a moment later. A signed-in visitor's scores come with the page.

**What the browser kept is carried into the account on the first signed-in page** —
`carryOver` (`store/bootstrap.ts`), called from `restoreLetters` and, before it wipes anything,
from the email sign-in form; `POST /api/user/carry` on the server. It is taken only into what the
account has not made its own — a course with no row, settings still every one at the default —
which is what lets it be offered on every page that finds a copy, and lets a used account sign
into any browser without being overwritten. **The layout is the one setting whose default is not
one value**: an account starts on the layout of the page it signed up from (the user hook in
`server/auth.mts` reads it off the form's `callbackURL`), since a visitor who signs up straight
away has no copy to bring it, and so any language's layout counts as untouched. The levels come from the browser here, which
`POST /api/learn` never accepts: an anonymous visitor's progress was the browser's either way,
and `keptCourse` (`constants/learn.ts`) checks the copy as a tally is checked. The copy goes once
the account answers and stays when no answer came. **When the account takes anything, the page
loads again**, since the new-letter card watches the level and would greet every letter from one
to twelve at once. **Rolling the image
back past the split costs every anonymous visitor their letter scores** — the version before it
reads the cookie alone — though not their levels.

The cookie is compressed, since `encodeURIComponent` alone would inflate it. **Nothing older
than the split is read**, by a decision taken while there were next to no anonymous visitors:
letters a cookie still carries are dropped, and so is a course written before there was one per
language. A cookie `decode` cannot read at all is cleared by `hydrateStore` rather than left to
ride on every request until the next save writes over it; one with a branch of the wrong shape
loses that branch alone. `accuracy` is kept to four places (`constants/learn.ts`), which was for the cookie's sake.

**There is exactly one thing the two halves do not both do, and it is the statistic.**
`processAddStatistic` passes a no-op as its client half: a session goes to the server or nowhere.
Nothing an anonymous visitor keeps is collected, and what they do keep stays in the browser
until an account of theirs takes it.

**`processAction` and `requestJSON` both do nothing when `import.meta.env.SSR`, and that is
load-bearing.** `init()` runs during SSR and generates a lesson, which goes through
`processAction` — and for a signed-in visitor `user.email` is set by then, so without them a
render would try to *persist* it, through a relative url node's `fetch` rejects. A render must
not write; those two guards are what says so.

## Directory map

```
app/            The app directory react-router is pointed at.
  root.tsx        The document, the root loader that builds the store, StoreContext.
  entry.client.tsx  The hydration, and what sends a broken page's error to the server.
  entry.server.tsx  The render, carrying the content security policy's nonce.
  routes.ts       The url surface, flat.
  routes/         One directory per url, named after it. A page is index.tsx with the
                  framework exports beside it; layout.tsx is the frame. robots-txt.ts,
                  sitemap-xml.ts and practice/next.ts are resource routes — loader, no
                  component.
                  A route's own parts stay nested under it in PascalCase.
  components/     Everything reused across routes, one directory per component holding
                  index.tsx, so a component is imported by its directory. Form/ is the
                  react-hook-form plumbing; see ## Modes for the rest.
server/         index.mts (the node bootstrap) and app.mts (the express app). Plus
                controllers/api/ (routers), queries/ (drizzle), schema.mts +
                authSchema.mts, auth.mts, migrations/, seed/, hydrateStore.mts,
                loadContext.mts, and config.mts + database.mts, the two bootstraps.
store/          index.ts (factory), react.tsx (StoreContext, useSelector, useActions +
                a hook per domain that has moved out), actions.ts (where those bags are
                kept), bootstrap.ts (init and clearAppData), slices/.
constants/      i18n/ (the words on screen, a json per locale), defaultState.ts,
                avatars.ts (the pictures an account can wear, by theme),
                meta.ts (page copy + the meta tag builder), learn.ts (the progression), lessonKinds.ts (what kinds of lesson Learn deals, and
                how often), metrics.ts (what a finished run is reported as),
                texts.ts (the catalogue's bounds), tips.ts (the advice's order and links) +
                quotes/ (a list of quotes per language),
                guide.ts (/guide's sections, which the advice links into), race.ts,
                and the per-language keyboard data.
utils/          Shared helpers, all isomorphic and none holding state: api.ts is the
                http client, session.ts builds the row a finished run is filed as.
static/         SCSS sources, and fonts/ — the seven woff2 files, and nothing else.
public/         Copied to build/client/ verbatim: the icons, the metronome sample,
                og-<locale>.png (the link cards), animals/ — the forty racers, each still and
                in four moving states, fetched one racer at a time and drawn inline by
                components/Animal — and avatars/ — the pictures an account can
                wear, by a fixed path so the header loads the one it shows rather than a
                chunk of all of them, with their MIT license — and deliberately no images/.
types/          Ambient declarations: stylesheets, vite's client types, jsx-a11y, and
                i18next's typed keys.
scripts/        `npm run fonts` (downloads the faces, writes _fonts.scss),
                `npm run avatars` (downloads the pictures constants/avatars.ts names),
                `npm run mail-token` (mints the gmail refresh token), og-image.html and
                icon.html (what the link cards and the icons are drawn from), and
                screenshot.mts (which renders either to a png). smoke.mts is
                `npm run smoke`, the browser check.
```

There is no `client/`: the css imports and store creation sit in `app/root.tsx`. **The two
entries are react-router's own defaults, written out with `react-router reveal` for one change
each** — the client reports what breaks in the browser, the server hands the nonce to the render
— so the rest of each is the default and should stay it; don't hand-write either. A running dev
server only notices an entry appearing or going on a restart. See
[Routes and types](#routes-and-types) for why the app directory may not be the repo root.

The `static/` ↔ `public/` split is the rule for every asset: if something is reached through
an `import` or a relative `url()` it belongs in `static/`; if it is fetched by a fixed
root-relative path (`/images/…`, `/media/…`) it belongs in `public/` and must never be
imported, because the bundler does not rewrite those paths.

## Conventions

### Reaching the store

**A component reaches the store itself.** `useSelector(selector)` for data and
`useActions()` for the actions, both from `store/react`, and every component is imported by its
directory: `import Keypad from 'components/Keypad'`.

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
`useRaceActions()`, `usePracticeActions()`, `useLearnActions()` — and it answers with the same kind of bag under
the same promise. **`actionsFor` (`store/actions.ts`) is what keeps it**: one bag per (store,
factory) pair in a `WeakMap`, so the identity is stable for the store's whole life and a
request's actions are collected with the request's store. **A `useMemo` would not do**: react
may throw one away, and these go in dependency arrays. It sits in a module of its own rather
than in `store/react.tsx` because react is not its only caller — `store/bootstrap.ts` reaches
a mode's clear action and has to get the same bag. Every domain that moves out is one line
beside those two; `useActions()` keeps whatever has not moved yet.

**Most components are functions; four are classes** — `RenderField`, `Slider`,
`DayPickerField` and `Track`. `Track`,
in `routes/race`, is the one that should stay a class: it is imperative in a way hooks would only
disguise — a socket that carries the whole race state, and
handlers that must read it as it stands at the keystroke. The file therefore holds two
components: the class, and a small function component around it that does the store reading and
renders it. That one is the file's default export, so callers still import the directory.

### Routing

**Routing** is react-router 8 in framework mode. `app/routes.ts` is the whole url surface and the
only place a path is written down; there is no `<Routes>` or `<Route>` element anywhere.

- **A route module is a component's `index.tsx` with framework exports beside it** — `loader`,
  `meta`, `headers`, `ErrorBoundary`, and `default` for the component.
  `import type { Route } from './+types/index'` types all of them.
- **`layout()` adds a component, not a path segment.** Every path in `app/routes.ts` is absolute,
  so a tabs component and the page it frames nest in the tree without the url nesting.
- **A loader is how a route says a url makes no sense** — throw `data(null, { status: 404 })` and
  re-export `components/NotFound/boundary.tsx` as `ErrorBoundary` so the 404 is drawn in place.
  There is no dynamic segment in the tree, so `/race/anything` is caught by the catch-all below
  like any other typo.
- **`route('*')` renders `NotFound` in place with a real 404.** Its loader *returns*
  `data(null, { status: 404 })` rather than throwing — that url is a match, not an error. It is
  not a redirect: a 301 onto an error page tells a crawler the url permanently moved, and hides
  the mistyped address from the visitor.
- **A redirect is a loader too.** `/authorization` and `/settings` have no page of
  their own, so each is an `index.ts` in its section's directory that does nothing but
  `return localeRedirect(…)` at the tab it opens on; `/learn` is the same, pointing at `/`. **A page that needs an
  account turns nobody away**: `/settings/account`, `/statistic` and `/race/laps` ask the
  session in their loader and answer `null` without one, and the page says at 200 what an account
  would keep there, over `components/SignInLinks`. `/options/*` is where the settings used to be,
  and redirects to the same tab under `/settings`.
- **Signing in brings a visitor back to the page they pressed it on**, through
  `components/returnTo.ts`: the link carries the page in the history entry's state, which no link
  from outside can set. A link to `/authorization/sign-in` therefore passes `useReturnState()`.
- **Every page is answered once per locale, and the url is what says which.** English is at the
  root, Russian under `/ru` and German under `/de`, out of the same files — `pages(locale)` in
  `app/routes.ts` builds the tree once for each, giving every copy after the first ids of its own. **A path is written once,
  unprefixed, and three things put the prefix on it**: `components/Link` (import it rather than
  react-router's `Link`), `useLocaleNavigate` and `localeRedirect`. Anything comparing the
  pathname compares `barePath(pathname)`, or every page under `/ru` matches `/`. `useLocale()`
  reads the locale off the url, on the server and in the browser alike; `utils/locale.ts` has the
  rest, and the footer's switcher is the one link that crosses locales on purpose — with
  `reloadDocument`, so the server builds the page again in the new language. **A locale is
  served before it is offered**: `OFFERED` there is what the switcher lists and what search
  engines may index, and a locale joins it once its pages are written rather than once they
  answer — until then they are the english pages under another prefix.
- **`components/NavLink.tsx` is not react-router's `NavLink`**, which takes a `className`
  function handed `{ isActive }`. Ours renders a `<span>` for the current section rather than an
  anchor and keeps `activeClassName` as its own prop. Don't swap one for the other; the markup
  differs.

**Forms are deliberately not `action`s.** Sign-in, sign-up, restore-access and the settings pages
all stay on `react-hook-form` + `fetchJSON`. They are submits, not loads,
and routing them through a route `action` would take the client-side validation — `mode:
'onChange'`, a disabled submit driven by `formState.isValid` — away from the form that owns it.

### Words on screen

**What a visitor reads is a key in `constants/i18n/<locale>.json`, and i18next reads it.** Strings
move into those files area by area, so a literal still in a component is one not moved yet rather
than an exception. English is the source: a key is added there first.

- **One instance per locale, never switched.** `constants/i18n/index.ts` builds one for each at
  import, with the messages bundled in and `initAsync: false`, and `i18nFor(locale)` picks one.
  A single instance moved with `changeLanguage` would be shared by every request the server is
  rendering at once, and one visitor's page could come out in another's language.
- **The provider is in `app/root.tsx`'s `Layout`, not `App`**, so an error page is in the
  visitor's language too. A component reads it with `useTranslation()`.
- **Keys are typed.** `types/i18next.d.ts` points i18next's `CustomTypeOptions` at `en.json`, so
  `t('footer.hepl')` is a compile error, and so is leaving out a `{{value}}` the message needs.
- **The format is i18next's own**: nested keys, `{{name}}` for a value, and a plural is one key per
  category `Intl.PluralRules` names — `_one` and `_other` in english and german, `_one` `_few`
  `_many` `_other` in russian. The test beside it checks the rest against english, so a locale cannot
  ship with a key missing, a stale one kept, or a plural form its language needs left out.
- **A new language is a json, a line in `resources` and an entry in `LOCALES`** (`utils/locale.ts`),
  and then its pages and its link card (`scripts/og-image.html`); `OFFERED` only once they are
  written.

### Buttons

**Every button in the app is `components/Button`, and there is no second way to draw one.**
`.button` in `static/styles/components/_button.scss` is what it wears, and nothing applies that
class by hand — a raw `<button className="button">` is the same box with none of what the
component carries. Two things about it are decisions rather than plumbing:

- **`to` makes it a `<Link>`, and that is the whole discriminant.** A button that navigates is
  drawn exactly like one that acts — `/verify` and the sign-out page both offer their way on as
  a link — so it is one component with a union of props rather than a class an anchor borrows.
  The stylesheet undoes the underline and the inline `display` for that case.
- **`isLoader` takes the press away with it.** The spinner replaces the label and the button
  goes `disabled` in the same breath, since a spinner over a control that can still be pressed
  invites a second submit. A submit that also wants `disabled={!isValid}` still says so — the two
  are or'd. **The spinner is `Button/Arc`, not `components/Loader`**: the Loader is the page's —
  a scrap of keyboard typing a fresh word each time — and at a label's size its keys are specks.

The text button — `<button type="button" className="link">` — is deliberately **not** this
component and has no component of its own: it is a link that happens not to navigate, so it
takes `.link` from `_base.scss` like an `<a>` does.

**An icon button is `.icon-button`, a global class in
`static/styles/components/_icon-button.scss`, and it is a class rather than a component on
purpose** — everything a wrapper would carry is a drawing decision, which is the same argument
[Icons](#icons) makes about `icons.tsx`, and one of the five is not a `<button>` at all (the
header's gear is a `NavLink`). What the class owns is the box, the colour and the hover; the
drawing inside says its own size beside itself, as every other icon here does.

- **24px is the floor and it is not taste**: WCAG 2.5.8 asks for a 24×24 target.
- **`.icon-button_boxed` is the two in the header** — 36px and a `--tt-radius` fill on hover.
  They stand on the ground, so a box is what says they are a target at all; the other three sit
  in a card or a field, where a second box reads as a panel inside a panel.
- **`components/ContextualSettings`'s gear deliberately takes neither**, and its stylesheet says
  so. It is drawn at opacity 0.28 because it shares the screen with the line being read; a
  shared class whose job is to look like a control is the one thing it may not have.

### Checkboxes and radios

**`components/Checkbox` and `components/RadioGroup` are for forms, and a setting is never one.**
A setting applies as it is pressed and is a `Segmented`, where both answers have a name; these
are for a form that is submitted — a consent, a choice among a few. Both are the native input
with its drawing taken away, so the keyboard, the label click and the screen reader come for
free: the radios move with the arrows without a line of script, which `Segmented` had to be
taught in `radioGroup.ts`. The radio is drawn 20px to the checkbox's 18 on purpose, because a
circle at the same width reads as the smaller of the two. Nothing in the app uses either yet;
`/kit`, a page that answers only in development, draws them beside every other control.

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

**Don't introduce an icon font.** Every url a stylesheet names is a file the bundler emits, so
one costs megabytes of webfonts to draw a dozen icons. Lucide is tree-shaken: what ships
is the drawings the tree imports and nothing else.

### Styling and the design system

**How things are drawn is the `styling` skill.** Four of its rules are here:

- **Two flavors, distinguished by filename.** `*.module.scss` → CSS modules, reached as
  `className={styles.foo}`; plain `*.scss` and everything in `static/styles/**` → global,
  reached as `className`, with `classnames` when conditional. Both appear on one element in
  places. **No dynamic key into a module** — a class name built at runtime is one no grep finds.
- **`_tokens.scss` is the only place a colour is written down**, and a literal hex anywhere else
  is a bug: it can only be right in one of the two themes. One set of names, two sets of values —
  light on `:root`, dark under `[data-theme='dark']` — and under `[data-theme='system']` while
  the visitor's own system is dark, which is the default. Each set is a *base* (what a light or
  dark ground needs: the keyboard, the charts, the formulas) and a *palette* of eight, with
  `--tt-accent` among them — the skill has the split. **A visitor picks one palette per theme**
  on `/settings/appearance` — ours, or an editor theme from `$light-palettes` / `$dark-palettes` —
  and `constants/palettes.test.ts` holds every one to the same contrast. There is exactly one
  exception and it is not a stylesheet: `server/email-templates/theme.mts`, because an inbox
  resolves no custom property (and mail stays in our palette).
- **The same rule holds for size.** Every interface size comes from the nine-step type scale
  (`--tt-text-2xs` … `--tt-text-4xl`) and the six-step space scale (`--tt-space-1…6`), both in
  rem from the 16px browser root, so a visitor who has set a larger default gets a larger
  interface. A literal `font-size: 22px` is as much a bug as a literal hex. A control's own
  padding is `em` rather than `rem`, so that it follows the size of the control instead of the
  document. What serves the *drawing* rather than the text stays px — hairlines, radii, icon
  boxes, the keyboards. And the
  rule that matters more than either: **never give a box with text in it a fixed height** —
  `padding` and `min-height`, so it grows.
- **The keypad and the typing line are deliberately outside the *size* system**, and both say so
  in their own stylesheets: the keyboard is a drawing of a physical board rather than a piece of
  text, and the line is measured against the words in front of the visitor rather than against
  the chrome around them. Their **colours are tokens like everything else** — the keycap's own
  set is `--tt-cap-*`, which is what makes `classic` follow the theme rather than staying a
  light-grey board on a dark page.

### Dates and forms

**Dates.** `date-fns` only; its format tokens are `yyyy` and `dd`, not `YYYY` and `DD`.

**Forms.** `react-hook-form`. A form calls
`useAppForm(validate)` (`components/Form/useAppForm.ts`), wraps its markup in `FormProvider`, and
uses `components/Form/Field` for each input:

- `useAppForm` runs in `mode: 'onChange'`, because every submit button is disabled through
  `!formState.isValid` and that would otherwise stay stale until the first submit attempt.
- Validators in `utils/validation.ts` return a flat `{ field: rule }` map and the forms
  compose them with object spread. `useAppForm` adapts that to a resolver; keep the shape.
  **A rule is a name, not a sentence** (`required`, `passwordLength`, …) — `useAppForm` words it
  under `validation.*` in the visitor's language, which keeps the module free of i18n: the server
  imports it for `PASSWORD_MIN_LENGTH`.
- `components/Form/Field` translates react-hook-form's `field`/`fieldState`/`formState` into the
  `input`/`meta` pair `components/RenderField` expects. It also carries `normalize`, the `(event, newValue)` `onChange` signature, and a
  local `active` flag, none of which react-hook-form has.
- Field errors from the API arrive as `{ field: message }` too; push them in with
  `components/Form/setServerErrors`.
- **`RenderField` builds its `id` as `field-${name}`, so a field name is a document-wide id, and
  two forms on one page may not share one** — on `/settings/account` a label would reach the
  change-password input behind the delete-account modal.

### State and slices

**State is plain objects**, held immutably by convention: `state.user.keyboard`, and an
action returns a new object rather than touching the one it was handed. A selector reads
the branch straight, and an untouched branch keeps its reference, which is what
`useSelector`'s shallow compare relies on. Three rules keep that true:

- **Deep merges go through `mergeState`** (`utils/index.ts`). An array in the source *replaces*
  the one it lands on — the learn mode's `letters` arrives whole, and lodash's `merge` would
  merge it index by index. A branch the source doesn't mention keeps its reference, which is
  what makes the shallow compare above work.
- **Nothing may mutate.** `initialState` is `_.cloneDeep(defaults.<slice>)` so live state
  never aliases `constants/defaultState`, and `mergeState` rebuilds every object it copies
  from — including `setData`, which destructures and delegates rather than touching the `/user`
  response in place.
- **State must survive being serialised into the page**, because that is the whole of
  hydration. No Sets, Maps or class instances: `pressedKeys` and `pressedWrongKeys` are plain
  arrays kept unique through `_.union` / `_.difference` / `_.without`. (React-router's own serialisation is
  richer than JSON and would carry a `Date` — the store still holds none, and the two
  timestamps a statistic row has stay in the loader's data rather than in the store.)

The one thing already in the store that breaks that last rule is `race.socket`, a live
Socket.IO client — it is only ever set in the browser, so it never reaches the server render.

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
domain that has moved out for itself, so writing to a slice means one thing everywhere.
`SliceWriter` in `store/types.ts` is the type they share, and `SliceApi` extends it.

**`store/bootstrap.ts` is what the application does to itself, and no slice owns it** —
`init` and `clearAppData`. A slice reaching sideways into five others through `get()` is the
one shape the store cannot express as a dependency; here the reaching is the module's whole
job, and it is the only place allowed to do it. Both take
the store, which a slice action has as its `store` argument, and two callers are inside the
store — a 401 and a sign-out in `store/slices/fetch.ts`. A component reaches them through `useAppActions()`.

**`store/types.ts` holds the shared shape, and each slice declares its own actions.**
`<Slice>Actions` lives beside the implementation it describes — `UserActions` in
`store/slices/user.ts`, `RaceActions` in the race module — and `types.ts` imports the three that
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
rather than letting a name be quietly shadowed. Only the data keys are serialized; `serialize(store)` in `store/index.ts` picks them by name.

**No mode has actions in the store, and `StoreActions` is `main`, `user` and `fetch` — the core
the modes are written against.** `race`, `practice` and `learn` keep data there and nothing
else: the factory returns the data alone and `create<Domain>Actions(store)` beside it is what
changes it. So a mode's action names are its module's rather than global, and `get()` cannot
reach them — anything wanting one imports it and says so, which the types enforce rather than
agreement. Inside a domain the actions are plain consts calling each other directly.

**A mode may reach the core and the core may not reach a mode.** A mode calls `typeChar`,
`addTouch`, `processAddStatistic`, `processAction` and `fetchJSON` through `store.getState()`,
while nothing in `main`, `user` or `fetch` knows a mode module exists. Anything that would point
up belongs somewhere else: a fan-out across every domain is `store/bootstrap.ts`'s (`init`,
`clearAppData`, `setData`, `getData`), and a run clock belongs to whichever mode is running it,
which is why `discountAwayTime` is split — see [the `typing-loop`
skill](.claude/skills/typing-loop/SKILL.md).

**The import graph is the statement**: `bootstrap` → every domain; a mode → the core; the core →
nothing. When adding an action, which of those three it is, is the thing to get right — and
`store.getState()` not answering with a mode's actions is what makes guessing wrong a compile
error rather than a habit.

Every domain has a way to clear itself: `clear<Slice>State` for the three still in the store,
and `clearState` for each of the three that have moved out. `set<Slice>State` is not
universal: `main` and `practice` have none, since nothing merges into either from outside.
`learn` has a `setProgress` instead, which takes every course's level and letter scores whole
(`setCourseProgress` is one course, whole): they arrive whole, from the server or the browser's
keeping, and a deep merge over an array of letters is
exactly the corruption `mergeState`'s array rule exists to prevent. Both have a `setHistory` on
the same terms: `/api/user`'s `history` branch, a signed-in visitor's last runs, replaced whole.
Anything throttled (`_.throttle` around a save) is built **inside** the factory, so it is per
store rather than per module: at module level one signed-in visitor's save would swallow the
next visitor's, since the server creates a store per request.

Store shape: `main`, `user`, `fetch`, `practice`, `learn`, `race` — form state is
react-hook-form's, not the store's. All six hold data; three of them (`main`, `user`, `fetch`) still hold actions.

### ESLint

**ESLint** — flat config in `eslint.config.mjs`, ESLint 10. There is no preset: the config is
assembled from the plugins' own `recommended` sets — `@eslint/js`, `eslint-plugin-import-x`, `eslint-plugin-react` (plus its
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

And one rule is off against the preset: **`@stylistic/list-style`**, which since 6.0 allows a
wrapped list only one item per line, where the tree packs several up to `max-len`. The two
bracket-spacing rules it replaced stand in for it; both are deprecated, so stylistic 7 forces
the choice. A type alias that opens with `|` or `&` ends its first line with `=`.

Neither of the two settings can be expressed by Prettier or Biome, which is the reason formatting stays inside
ESLint rather than moving to a formatter.

The short override list is all justified by the tree, not by taste — `react/prop-types` off
(no propTypes anywhere), `import-x/no-named-as-default-member` off (`importPlugin.flatConfigs`
in the config file itself trips it), and `no-console` / `no-underscore-dangle` / `@stylistic/max-len` kept on because
the code already carries `eslint-disable` comments for them.

`jsx-runtime` means **no `import React` for JSX** — React 19 with Vite's automatic runtime
needs it only when the file actually references `React.something`. Importing it unused is now
a `no-unused-vars` error.

`eslint-plugin-react-hooks` is on at v7, whose `recommended` is the whole React Compiler rule
set (`purity`, `refs`, `immutability`, …). Nothing disables a rule from it.

`npm run lint` is `eslint .` and covers the whole repo. Ignores (`build/`, `.react-router/`,
`design/`) are in the config, since flat config reads no `.eslintignore`. **Keeping `build/` in that list matters** — the bundled output is one
enormous line and every stylistic rule fires on it, thousands of errors deep. `design/` is
there for the same reason and is easy to miss, because it is gitignored: it is reference
material rather than source, and the mock's generated runtime alone is 850 errors deep — enough
to fail `npm run build`, which runs the lint.

`npm run build` runs `npm run lint`, `npm run typecheck` and `npm test`, stopping on any. The
image does not — it runs `react-router build` alone, since a deploy should not fail on what CI
already passed — and what keeps a broken build off the server is that CI only publishes an image
after the checks on that commit pass: `latest` cannot point at a red master. `npm start` does
**not** run them either — do it yourself while working.

### TypeScript

**The tree is TypeScript, `strict` and `checkJs` both on.** Three extensions are in play and
each one is load-bearing:

| extension | where | why not plain `.ts` |
|---|---|---|
| `.ts` / `.tsx` | `app/` `constants/` `store/` `utils/`, and `react-router.config.ts` at the root | — |
| `.mts` | every file in `server/**`, plus `vitest.config.mts` | node runs `server/index.mts` itself, stripping the types, and the rest of `server/**` keeps the extension so nothing at the filename lies about which half of the tree a file is in — even though most of it goes through vite now, as the ssr build's graph |
| `.cjs` | `server/config/default.cjs`, `server/config/production.cjs` | the only CommonJS left. The `config` package resolves these two by name and `require`s them, so they cannot be ESM. `allowJs` exists for them and for nothing else |

`constants/languages/types.ts` holds the domain vocabulary below as real types — `Key`,
`Finger`, `Hand`, `Row`, `KeyType` — and `layout()` beside it returns `Key[]`, so every
keyboard is built as that type rather than asserted to be one.

- **`typescript` is pinned below 7 on purpose.** 7.0 is the native port and `typescript-eslint`
  does not accept it yet (`>=4.8.4 <6.1.0`), so taking it would mean no lint at all on the
  typed files — a bad trade.
- `types/styles.d.ts` is what makes `import styles from './x.module.scss'` typecheck, as
  `Record<string, string>`; nothing narrower is knowable, since the keys come from sass.
  `types/vite.d.ts` is one triple-slash reference to `vite/client`, which is what types
  `import.meta.env`. It cannot go in `compilerOptions.types` instead: that field is a
  whitelist, and naming one entry would drop every `@types/*` package.
  `types/modules.d.ts` declares `eslint-plugin-jsx-a11y`, which ships no types of its own.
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

**`import` carries types and `require()` does not** — `moduleResolution: bundler` only resolves
`import`, so a CommonJS module arrives as `any` and the eight `@types/*` packages in
`devDependencies` do nothing for it. With `server/**` on ESM they work: express types its
handlers and its `Request`, socket.io its namespace, and drizzle infers every row type from the
schema. Don't reach for `require` to break a cycle; it silently costs the types.

What that leaves:

- **`server/types.mts` is the shared vocabulary** — `SessionHandler` / `SessionRequest` /
  `SessionUser`, `APIErrorOptions`, `FieldErrors` and the email-template types. It exports types
  and nothing else, so the file emits nothing and no one imports it for a value. The race mode
  has its own beside it, `controllers/modes/race/types.mts`.
- **No row type is written by hand.** `typeof texts.$inferSelect` is the text row and
  `getSettings`'s return type is the settings row. Don't write an interface for either; there
  would be nothing to keep it from drifting.
- **`SessionRequest.authUser` is optional**, because express declares `user` that way and a handler
  demanding it would not be assignable to `RequestHandler`. `controllers/api/authenticate.mts` is
  what actually guarantees it, so a handler behind it reads `req.authUser!`.
- **`server/config.mts` holds the one `require` left in the tree**, and the comment there says
  why: `NODE_CONFIG_DIR` must be set before the `config` package is first evaluated, and an
  import declaration is hoisted above every statement in its own module. A dynamic import
  expresses the ordering too, at the price of making most of `server/**` asynchronous. The same
  file declares `AppConfig` and wraps `config.get`, which is generic over a type it cannot
  infer — without the wrapper every call site would quietly read back `unknown`.
- **`server/database.mts` builds the pool as an import side effect**, and *when* it runs does not
  matter: `pg`'s Pool connects lazily on the first query, and drizzle carries the schema on the
  instance rather than registering models globally. There is no connect-then-load ordering for
  the import list to preserve.

**`declare` on a class field emits nothing**, and `Race` and `Racer` both need that: their
constructors are `_.defaults(this, options)`, and a real field declaration would be defined as
`undefined` ahead of the constructor body — which is exactly what `_.defaults` skips, so the
option would be dropped and the field stay empty. Fields the constructor genuinely assigns are
declared normally.

**`_.defaults` walks the prototype too, and that is a trap worth knowing about**: an option whose
name matches a *method* is not undefined either, so it is dropped in silence — which is why
`RacerOptions` says `participantType` rather than `type`, a name `Racer.type()` would swallow.
Don't name an option after a method.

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

**Every layout is the same 54 keys, so the board is written once**: `constants/languages/board.ts`
knows each key's finger and hand, and a layout in `constants/languages/*/keyboards/*.ts` is four
rows of what its keys type, with and without Shift. `layout()` turns that into an array of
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

**How a keystroke becomes typing is the `typing-loop` skill.** Five of its rules are here:

- **A keystroke is only typing while the surface has focus, and there are no exceptions.**
  `components/TypingSurface` is where that rule lives; `useTypingLoop` is its insides and is
  called nowhere else. Nothing is attached to the dom — the keystrokes arrive as React props on
  the element, which is what lets a class component wear the surface as readily as a function
  one.
- **What a keystroke means is the mode's own decision.** Each mode hands its own `onType` to the
  surface, and that handler decides hit or miss, advances the lesson or the text, tallies through
  `addTouch(expected, actual)` and calls `typeChar(char, !hit)` for the keypad. There is no
  stored "current mode" to read this off — the url is it.
- **Time nobody was typing is not charged**, whether the browser saw the focus leave or only saw
  the pause: the focus half is a *shift* of `sessionStatistic.start`, `lastAt` and the run's
  `startedAt` rather than a paused state, and the pause half is `MAX_PRESS_MS` (5 s) in
  `store/slices/main.ts`. `discountAwayTime(ms)` is the core's half and moves the session's clock
  alone; **Learn and Practice** each own a `discountAway` that moves their own run on top of it,
  where Race takes the core's alone — its clock is `Race.startedAt` on the server.
- **A session is written when a run ends, and only then** — `processAddStatistic({ mode, textId })`
  — and both Learn and Practice zero the statistic immediately after, so a row is one run.
  **Written only for a signed-in visitor**, and not for a Learn lesson whose kind is off the
  record (`constants/lessonKinds.ts`). Anything keyed on `sessionStatistic.start` has to
  reckon with it moving.
- **The loop reads `keydown` and `e.key`**, never `keypress`/`e.which`: `e.key` is the character
  the visitor's layout actually produced. `'Enter'` becomes `'\n'`; a key that is not a character
  is left out, and neither a shortcut nor a held key's repeats is typing.

## Modes

Listed in `app/routes.ts` like everything else. **There are three, and nothing stores which one
is active — the url is it.** Migration `0007` renames the sessions a deleted fourth mode wrote
under `mode: 'game'` to `race`, because the statistic filter only knows the three and would hide
them otherwise.

**No mode has tabs, and none has anything left to configure**: the server picks the text in
Practice and the progress picks the letters in Learn, and race's submenu was down to one tab. So
`/race/laps` is reachable by url alone for now — still a real page and still the only reader of
`race_results`; what it needs before it earns a link back is a figure a lap can be compared by,
which [the `race-mode` skill](.claude/skills/race-mode/SKILL.md) spells out.

- **`/`** — the learn mode: the alphabet a letter at a time, then capitals and the marks,
  drilled where the visitor is weakest — a course per language, picked by the layout. **It is the home page**, and lives at `app/routes/home/` because a directory under
  `routes/` is named after the url it answers rather than after what it draws. **There is no
  landing page in front of it** — a menu the header already carries has no business standing
  between a visitor and the thing they came for. `/learn` is an `index.ts` redirect, kept because
  it is the url a visitor would guess, and `components/sections.tsx` points Learn at `/`. That is
  also why `components/NavLink` matches on a segment boundary: `^/` alone is true of every url,
  so every page would draw Learn as the section you are already in. See [the
  `learn-and-practice` skill](.claude/skills/learn-and-practice/SKILL.md).
- **`/practice`** — real passages from a catalogue the app ships, one after another. The rows in
  `texts` belong to nobody, cannot be
  browsed, added to or chosen from, and **the catalogue never reaches the client** — the server
  knows what has been typed and answers with one row. See [the `learn-and-practice` skill](.claude/skills/learn-and-practice/SKILL.md).
- **`/race`** — multiplayer, Socket.IO: the same text against other people in real time, or
  alone against the clock when nobody else is here. See [the `race-mode` skill](.claude/skills/race-mode/SKILL.md) —
  what is unfinished is the in-memory store.

Shared UI, all under `app/components/`: `Keypad` (on-screen keyboard highlighting
pressed/wrong/next keys, in one of four treatments, with its own settings gear, and the hands on
the home row while the line is veiled — a key the visitor knows is lit as next only after a
pause; the `visitor-settings` skill says why),
`ContextualSettings` (that gear and the panel it opens), `LineSettings` / `KeypadSettings`
(the two groups it and the settings pages share), `Segmented` and `Setting` (+ `Setting/Grid` and `Setting/Group`)
(what a group is built out of), `TypingActions` (the readout, and a metronome that renders
nothing and only keeps the beat — its two controls are a settings row now, and
whatever reads out on the left — its `statistic` prop, required; Race has no bar, since its readout is the lanes, and
mounts the metronome by itself), `Metrics` (the stat block Learn and Practice pass as that prop:
a label over
a figure per tile with an arrow for the trend over the last runs, and the tiles are the caller's,
since what a run is worth is the mode's own business — plus a card on hover with the sum the
figure came from, in the visitor's own numbers, which `hints.tsx` beside it writes out from what
`metricsOf` returns), `ModeHead` (the mode's name at the top of its column, with the tagline rule below, plus an
`aside` slot on the right of that row — Race puts its state there, and Learn a piece of advice,
drawn out of the flow so the row never grows with it),
`TypingText` (the line itself), `TypingSurface` (the focusable box it is drawn in — see
[the `typing-loop` skill](.claude/skills/typing-loop/SKILL.md)), `Animal` (one of the forty racers, by name, still or in
one of its four moving states — it fetches the svg and puts it into the page, and the Race mode is
its only caller) and `Slider` (a Radix Slider behind an
rc-slider-shaped API — `min`/`max`/`step`/`defaultValue`/`onChange`/`vertical`, plus a
boolean `marks` that labels every step, since Radix has no marks of its own). A vertical
slider gets no height from `static/styles/components/_slider.scss`; the consumer must set one.

Other routes: `/authorization`, `/verify`, `/statistic`, `/guide`, `/help`, `/privacy`,
`/settings` (open to everybody, its account tab included), `/404`, `/robots.txt` and `/sitemap.xml`. There is no home
page besides the learn mode — `meta.pages` in the message files has a `home` and no `learn`,
because the title `/` carries is the site's own even when the page under it is a lesson.
**`/guide`, `/help` and `/privacy` are written to be read, and the `help-copy` skill carries all
three** — the voice, and how each is built. `/guide` is how to practise, and every claim on it
is a study's — named in a comment in the route module rather than on the page, which is advice
and not a paper; its card ids live in `constants/guide.ts` because the Learn advice links into
them. Two rules from the skill reach further than the pages: `/help`'s section
ids are a contract with the modes, because `ModeHead` builds the only link to it as
`/help#<mode>` — the id, not the name, which is a word in the visitor's language; and **a column that holds something about a person is a paragraph on
`/privacy`**, which is why adding one without touching that page is how it comes to be untrue.
Every number in `/help` is the number a constant actually uses, so a threshold changed is a
sentence to change.

**What a visitor can set is the `visitor-settings` skill.** Two of its rules are here:
**neither the keyboard tab nor the line tab owns its settings** — `components/LineSettings` and
`components/KeypadSettings` are the groups, and the pages are one of two ways in, the other
being the gear beside the thing it changes — and **a setting applies as it is pressed**, so
there is nothing to submit and nothing is a form. The third tab, appearance, is the theme, the
unit a speed is read out in and the two palettes, and has no gear. The fourth, courses, sets nothing: it is where a visitor starts
a Learn course over, the one way a level ever goes down.

## Learn and Practice

**Both single-player modes are the `learn-and-practice` skill.** Five of its rules are here:

- **`constants/learn.ts` is the whole of the progression, and both halves of the app run it** —
  each language's letter order, the thresholds and the pure functions over them. The server persists
  what `applyLesson` returns and the browser applies the same call optimistically, so the letter
  caps recolour with the keystroke that finished the lesson and an anonymous visitor gets the
  same arithmetic against what their browser keeps. Two implementations would be two to keep in step, which
  is why `constants/learn.test.ts` exists.
- **Lessons are generated in the browser, and progress is decided on the server.** A lesson is a
  rendering decision and needs no round trip; what a lesson was *worth* is a conclusion, and a
  conclusion the client draws is one the client can invent. `POST /api/learn` accepts only the
  per-letter tally and whether the lesson was the course's exam, and will not accept a level, a
  score or a pass. The progress rides down with the
  hydration payload rather than being fetched.
- **A lesson is `linesFor(level, language)` lines of `LINE_CHARS` (63)** — two at first, five once the
  marks open — counted rather than measured off the page, so a lesson is one size at every width.
  It grows because a two-line lesson got shorter as the typing got faster, and stamina is built
  by runs that lengthen. **The score counts two lines' worth of words at most**
  (`lessonMetrics`), which is what keeps it and its arrow comparable from level one to the last.
- **The arithmetic is `constants/metrics.ts`** — `metricsOf` is about keystrokes and a clock,
  which is the same question whatever produced the characters, where everything in `learn.ts` is
  about what a lesson *unlocked*. Speed counts only the keystrokes that landed, less the one that
  started the clock — except in a race, whose clock is the gun. The **score is
  the one figure that does not travel**: `scoreOf` multiplies by length, so over a 100–200
  character passage it would climb with whatever the catalogue handed over — Practice shows a
  passage count in its place.
- **Learn is a course per language** — `COURSES` in `constants/learn.ts`, each with its own
  letter order and marks — and **the progress is kept per course** (`learn.progress`, and a
  `language` column in both learn tables), since the marks are in both and a level in one says
  nothing about the other. The layout's language picks the course. **And the practice catalogue
  never reaches the browser** — it is not browsable or choosable, so `pickText` answers with one
  row.

## Statistic page

**The page is the `statistic-page` skill.** Three of its rules are here:

- **The page is behind an account, and that is what decides where the data comes from.** The sums
  come from the page's own **loader**, which calls `server/queries/statistic.mts` directly — the
  filter lives in the query string, so changing one is a navigation and the rows arrive with it.
  The loader returns `null` when there is no session and the page draws `SignInRequired`, at 200
  rather than as a redirect. The history is **not** in the hydration payload.
- **Colours are tokens in `_tokens.scss` like every other colour**, fetched by `useChartColours`
  because Recharts takes a colour as a *prop*. The fills were checked — and the speed chart's
  three computed — against simulated colour-vision deficiency rather than chosen; the skill
  carries the numbers and the checks. Don't change one by eye, and don't drop the hits/typos
  legend, which is what distinguishes that pair besides colour.
- **SSR renders the container and no marks**, since there is nothing to measure server-side, so a
  chart is never part of the server markup.

## Server

**The whole of this half is the `server` skill.** What is here is what the rest of this file leans
on:

- **Two files, and the split is the load-bearing part.** `server/index.mts` is the bootstrap and
  the one file node still runs itself — the http server, the sockets, the process lifecycle, and
  either vite in middleware mode or `build/server/index.js`. `server/app.mts` is the express app
  *and the entry of the ssr build*, so everything a request touches is on vite's side of the
  line. That is what keeps **one module graph over the request**, which is what lets a route
  loader `import` from `server/queries/` and reach the same connection pool the api routers use.
- **`server/utils/log.mts` is the only sanctioned way to say anything** — that is what lets the
  tree ban `no-console` without an `eslint-disable` per call site. Errors are `APIError`
  (`server/utils/APIError.mts`), normalized into JSON by `server/errors.mts`; its message goes
  back verbatim where anything unexpected gets the generic status message and the request id.
- **`user_settings` is flat and the store is not.** `user.line` and `user.keypad` are fifteen
  `line_*` / `keypad_*` columns, so a check constraint can guard each one; the nesting is rebuilt
  in `controllers/api/user.mts`, the only place that mapping is written down.
- **Every value those columns may hold is `SETTING_VALUES` in `constants/defaultState.ts`**, and
  three things read that one table: the union types below it, the `check` constraints in
  `server/schema.mts` (through the `oneOf` helper there), and `PATCH /api/user`, which refuses
  anything outside the list with a 400. `METRONOME_MIN_MS`/`MAX_MS` and `VOLUME_MIN`/`MAX` are the
  same idea for the settings that are a range rather than a set.
- **`typing_sessions.mode` is not a preference.** It is which mode a *saved* session was typed
  in, and it has to be stored because the row outlives its page and the statistic filter has no
  other way to know. Per-character rows merge across modes safely; per-session speed does not.
- **Mail cannot be sent without the `MAIL_*` trio**, and `server/email-templates/theme.mts` is
  the one place in the tree allowed to hold a colour outside `_tokens.scss` — an inbox resolves
  no custom property. **The google provider is off until `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET` are both set**; `googleEnabled` is what says so, and it is why
  `/authorization/sign-in` and `/authorization/sign-up` each have a loader of their own.

## Race mode

**The whole of this mode is the `race-mode` skill.** Three of its facts are here:

- **Socket.IO on namespace `/races`**, and the sockets are the one part of `server/**` that stays
  on node's side of the vite split — `server/index.mts` imports them rather than `app.mts`,
  because they attach to the http server. That is why `server/database.mts` caches its pool on
  `globalThis`, and why better-auth is constructed twice.
- **`/race` is the whole mode and a race has no url of its own.** Asking, waiting, racing and
  reading the result are states of one page, so there is no dynamic segment anywhere in
  `app/routes.ts`.
- **Races live in memory**, behind `server/controllers/modes/race/store.mts` — a restart takes any
  race in progress with it and the mode cannot span two processes. It is the one thing about the
  mode that is unfinished, and that module is the seam it closes through. `'endend'` is the
  literal status string used throughout: a typo, but load-bearing — don't rename it in isolation.

## Language data

`constants/languages/<lang>/` holds the keyboard layouts and the learn mode's vocabulary:
`learnWords.json`, letters only, `learnMarkedWords.ts`, the words with an apostrophe or a
hyphen inside, and `learnTexts.ts`, connected prose for the end of the course. `constants/languages/index.ts` aggregates those into `languages` (the word lists)
and `keyboards` (layouts tagged with their language), and `languageOf(keyboard)` is the one way
from a layout to its language. Only english carries `learnCombinations`, a count over running
text; russian and german have none to cite, and their combination lessons fall back on the runs
their word lists carry most often.

**Adding a language to Learn is a layout, a word list, its texts and a course** — `learnTexts.ts`
(the passages its last lessons are built from, and the exams, each carrying every unit of the
course, which `store/index.test.ts` checks), an entry in `COURSES` (`constants/learn.ts`), a column value the two learn tables' checks allow, and a line in the
dressing rates (`utils/generateLearnLesson.ts`). Every unit a course teaches must have a key on
every layout of its language, which `constants/learn.test.ts` checks: the plain russian layout
had no ё until the course needed it.

**Adding a language means a layout and, for Learn, a word list — and nothing is scraped.**
Scraped corpora once cost ~640 kB of literal keys in the client bundle for a frequency count
nothing read, and the scraper earned a `429` inside half a minute. Don't write another one. The
learn mode's list is a flat array with no counts at all — a word's weight comes from the
visitor's mastery, not from how common the word is.

`constants/languages/types.ts` is otherwise types-only, and carries one value for a reason:
**`LANGUAGE_NAMES`, with `LanguageName` derived from it** — `server/seed/catalogue.mts` walks the
list to build the catalogue in each language, and a second copy of the union written out by hand
is one that can disagree with the type.

**If a large json is ever imported into `LanguageCorpus`, assert it at the import rather than
leaving it to `satisfies` on the object literal.** Checking 150 kB of literal keys inside the
larger literal took `tsc --noEmit` from 3.6 seconds to 83, and an assertion is the same
guarantee in the same one place for free.

## Known issues

- **Mail only goes out locally with the three `MAIL_*` values in `.env`.** Without them — a fresh
  clone — signup answers as usual and delivers nothing. With them, test with a real mailbox:
  disposable inboxes on short public names (`maildrop.cc`) drop mail silently while gmail answers
  `250 OK`. What the callbacks do with mail *can* be checked without sending — stub
  `transporter.sendMail` in-process — but only in the same process, which a test driving a
  separate server over HTTP is not.
- **The live site is open to crawlers and every other deployment is closed** — `allowIndexing`
  is `false` unless the environment says otherwise, and only the production server's `.env`
  does. Don't flip the default, and don't open anything else without asking.
  What opening takes is three variables on the server, and they are `readme.md`'s *Opening the
  site*: `ALLOW_INDEXING=1`, and before it **`CONTROLLER_NAME` and `CONTROLLER_ADDRESS`** — GDPR
  wants the controller identified on `/privacy` with a postal address, and an email address is
  not that. It is deliberately not written into the markup: the address is somebody's own and
  has no business in git history, so it comes out of the environment through the page's loader, and
  the section is left out while either is empty. A production server that is open with neither
  set says so on start-up, beside the client-ip warning.
- `components/NavLink.tsx`, `components/Link.tsx`, `components/sections.tsx`,
  `components/useLocale.ts`, `components/returnTo.ts` and `components/useTypingLoop.ts` sit
  directly in `app/components/` rather than in a directory of their own — the
  one-directory-per-component rule isn't universal for a leaf helper with no stylesheet.
- **The multiplayer race lives in memory** — see the `## Race mode` pointer above. Closing it is
  a redis-backed `store.mts` and nothing else. Nothing else about the mode is missing.
- **better-auth is constructed twice**, once per module graph — the sockets reach `auth.mts`
  through node, `app.mts` reaches it through vite. Both instances work: the config is stateless
  and the sessions are rows, so this costs a second construction and nothing else. **Treat as
  permanent**: it closes only by moving the sockets onto vite's side of the split, and they need
  the http server, which exists once and only in the bootstrap.
