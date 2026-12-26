# touch-to-type

A touch-typing tutor with English, Russian and German layouts (including the Russian typewriter
layout). Three modes: a Learn mode that walks the alphabet a letter at a time, then capitals
and punctuation, and drills where you are weakest, real passages to practise on, and a
Socket.IO multiplayer race — which runs for one visitor against the clock when nobody else is
around.

Isomorphic React 19 + zustand on react-router 8 in framework mode, over Express + PostgreSQL,
built with Vite 8 and styled with SCSS. Sessions and accounts are better-auth's; every other
query goes through drizzle. The server renders the page and the root route's loader carries the
store into it; the browser hydrates and takes over.

Seven vitest suites (`npm test`) cover the store's actions, the learn mode's progression rules,
what a finished run is reported as, the statistic page's arithmetic, a racer's identity and
ranking, the race lifecycle, and the anonymous-state cookie. They run under two vitest projects
— jsdom for anything isomorphic, node for `server/**` — because the environment is what decides
`import.meta.env.SSR`,
and under node the store's client half would quietly short-circuit instead of running.
Nothing else is covered — no component render, no route, no socket — so verification of the
rest is manual. At minimum, run `npm run lint`.

GitHub Actions runs lint, typecheck, tests and a build on every push and pull request, plus one
check nothing else makes: a grep over `build/client` for server-only markers, since a route
module importing server code is only kept out of the browser by tree-shaking.

## Getting started

You need **Node 24.15+** and **PostgreSQL on `localhost:5432`** with a database named `ttt`.
Nothing creates the database for you — `createdb ttt` against a server you already run, or
let a container do both:

```bash
docker run -d --name ttt-pg -p 5432:5432 \
  -e POSTGRES_DB=ttt -e POSTGRES_PASSWORD=postgres postgres:18
```

Credentials and the auth secret come from the environment, never from `server/config/`,
which is committed. `pg` falls back to `PGUSER` and `PGPASSWORD` when the config names
neither, and better-auth reads its own secret directly. Copy `.env.example` to `.env` and fill
it in — `server/config.mts` loads that file on import, and it is gitignored — or export them:

```bash
export PGUSER=postgres PGPASSWORD=postgres
export BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
```

Yarn 4.18 ships with the repo, so enable corepack once instead of installing it:

```bash
corepack enable
yarn install
npm run db-migrate
npm run db-seed
npm start
```

`db-seed` fills the catalogue that `/practice` and `/race` both draw on. It is a separate step
because those texts are content rather than schema; skip it and neither mode has anything to
hand you. Run it again whenever `server/seed/catalogue.mts` changes: it adds the texts the table
lacks, takes out the ones no longer written there, and leaves the rest alone.

Open **http://localhost:5550**. The server is listening in ~3 seconds and the first request
takes another ~5 — Vite transforms the whole tree for SSR, and the server opens the pool and
generates a lesson on top of that. Every request after it is a few hundred milliseconds. Add
~20 seconds the first time, or after a dependency changes, while Vite optimises them.

It used to be 28 seconds before it even listened, and 48 to the first page, which looked exactly
like a hang.
That was `appDirectory: '.'` pointing react-router's file watcher at the whole repository,
`node_modules` included; see CLAUDE.md if you are ever tempted to point it there again.

There is no build step in development. Vite runs inside Express in middleware mode, and the
express app itself is loaded through it, so edits under `app/`, `store/`, `constants/`,
`utils/` and most of `server/` appear on the next page load with no restart and no rebuild.
Nothing restarts the bootstrap for you: the one thing Vite does not reload is the socket.io half
of `server/`, so restart by hand after editing that. `node --watch` used to do it and was removed
— it restarted the process while it was still starting, which closes the port again and shows the
browser *"This site can't be reached"* instead of a slow page.

`npm start` also passes `--conditions development`, which is not optional: vite and node would
otherwise resolve two different copies of `react-router`, and every page would answer 500.

## Commands

| | |
|---|---|
| `npm start` | development |
| `npm run lint` | eslint; `npm start` does **not** run it, but `npm run build` stops on its errors |
| `npm run eslint-fix` | the same, with `--fix` |
| `npm run typecheck` | route typegen, then `tsc --noEmit` over the whole tree — `strict` and `checkJs` are both on |
| `npm test` | vitest over the store, the learn rules, the run metrics, the statistic rows, the race identity and lifecycle, and the anonymous cookie |
| `npm run test-watch` | the same, watching |
| `npm run build` | lint → typecheck → test → `react-router build` (both bundles into `build/`) |
| `npm run start-prod` | serve the built bundle on the same port |
| `npm run smoke` | the built bundle in a real browser: a lesson, a passage and two races typed through in about a minute, on port 5552. Needs a build, a seeded database, and Edge on Windows or Chrome elsewhere |
| `npm run db-generate` | write a migration into `server/migrations/` from the schema |
| `npm run db-migrate` | apply the pending migrations |
| `npm run db-seed` | bring the text catalogue in step with `server/seed/catalogue.mts`: new texts added, dropped ones removed |
| `npm run db-studio` | drizzle's table browser |
| `npm run avatars` | refetch the avatar pictures into `public/avatars/` — only needed when the table in `constants/avatars.ts` changes |
| `npm run fonts` | refetch the three webfaces and rewrite `static/styles/_fonts.scss` — only needed when the request in `scripts/fonts.mts` changes |
| `npm run mail-token` | mint a `MAIL_REFRESH_TOKEN` for the gmail account mail is sent from — needed once the OAuth client is issued, and again every seven days while google still lists it as "Testing" |

## Layout

```
app/         root.tsx (the document, the store's loader, the store context around the tree),
             routes.ts (every url the app answers, flat — the only place a path is written
             down), routes/ (one directory per url, named after it) and components/
             (everything reused across them) — index.tsx per directory in both
server/      the node bootstrap, the Express app (also the SSR build's entry),
             controllers/api/ (routers), queries/ (drizzle), the schemas, migrations, seed/
store/       the zustand store: the factory, the react binding, one file per slice
constants/   initial state, page copy and meta tags, keyboard layouts, learn vocabulary
utils/       isomorphic helpers
static/      SCSS sources — the global sheet and the per-component partials — and fonts/
scripts/     one-off tooling: fonts.mts, which fetches the three faces; avatars.mts, which
             fetches the avatar pictures
public/      copied to build/client/ verbatim — the icons, the link cards, the avatars, media
types/       ambient declarations: stylesheets, vite's client types
```

Architecture and code conventions: [CLAUDE.md](CLAUDE.md). Seven chapters of it live beside it in
[.claude/skills/](.claude/skills/) — [server](.claude/skills/server/SKILL.md),
[styling](.claude/skills/styling/SKILL.md),
[typing-loop](.claude/skills/typing-loop/SKILL.md),
[learn-and-practice](.claude/skills/learn-and-practice/SKILL.md),
[statistic-page](.claude/skills/statistic-page/SKILL.md),
[visitor-settings](.claude/skills/visitor-settings/SKILL.md) and
[race-mode](.claude/skills/race-mode/SKILL.md) — so that a session only loads the one it needs;
CLAUDE.md keeps a pointer and the load-bearing facts for each. What is left in CLAUDE.md itself is
what applies to any edit.

## Configuration

`server/config/` is read by the `config` package: `default.cjs` for development,
`production.cjs` for the environment variables `compose.yaml` sets. They are the only CommonJS files left —
`config` resolves them by name and `require`s them. Everything reads them through
`server/config.mts`, which is where the expected shape is written down.

Database credentials, `BETTER_AUTH_SECRET` and the three mail values are deliberately **not**
in there — they come from the environment, so a committed file never carries them. See
`.env.example` for the full list of names. With the mail values unset, as in a fresh clone,
signup answers as usual and delivers nothing.

One of `CLIENT_IP_HEADER` and `TRUSTED_PROXIES` has to be set once the site is public: they
are how better-auth works out which address a request came from, and without either every
visitor it cannot identify shares one rate-limit bucket — three sign-ins per ten seconds for
the whole site. `.env.example` says what each takes; the server warns on start-up when neither
is set in production.

Two switches that look alike: `SERVE_BUILD=1` serves the bundle from `build/` (that's
`start-prod`), while `NODE_ENV=production` switches the config file. Locally you only want
the first — `production.cjs` expects the deployment's variables and crashes without them.

## Deploying

`compose.yaml` is the whole deployment on one server: postgres, a one-off migration, the app, a
daily backup, and Caddy in front for TLS. The server builds nothing: CI builds the image on every
push to master whose checks pass, and publishes it as `ghcr.io/uanikita/touch-to-type`. The
package has to be public for the server to pull it without logging in — set that once under the
package's settings on GitHub after the first publish.

On a box with Docker, clone the repo, write a `.env` beside it (the *docker compose* section of
`.env.example` says which names), point the domain's A record at the server and a `www` CNAME at
the domain (Caddy redirects it to the domain, with a certificate of its own), and:

```bash
docker compose up -d
```

That fills the catalogue too: the `migrate` service runs the seed after the migrations, on this
first start and on every one after it, where it adds the texts of a language that has none yet
and leaves the rest alone. After that, once CI's `image` job is green, every deploy is:

```bash
git pull
docker compose pull
docker compose up -d
docker image prune -f
```

It fetches the new image, applies pending migrations through `server/migrate.mts` and replaces the
app. A race in progress does not survive it. The prune drops the image it replaced, which
otherwise stays on the disk for good. `git pull` is still there for `compose.yaml` and the
`Caddyfile`, which live in the clone rather than in the image.

To go back to an earlier release, name its commit:

```bash
IMAGE_TAG=<commit sha> docker compose up -d
```

Mail goes out on port 587. Cloud hosts block 465 by default, Hetzner among them.

### Backups

The `backup` service writes a `pg_dump` into `backups/` beside `compose.yaml` once a day and keeps
two weeks of them; an old one is deleted only once a new one is there. That covers a bad migration or a deleted row, but not losing the server, since
the dumps sit on its own disk. For that, turn on the server's *Backups* in the Hetzner console, or
pull the directory down now and then:

```bash
scp -r <server>:<path-to-the-clone>/backups .
```

To restore one, stop the app so nothing writes in the middle, then:

```bash
docker compose stop app
docker compose exec backup pg_restore --clean --if-exists -d ttt /backups/ttt-<date>.dump
docker compose start app
```

### Monitoring

`GET /health` answers 200 when the database answers, a tenth of the disk is still free and the
newest dump in `backups/` is less than a day old, and 503 with the names of the failed checks
otherwise. `.github/workflows/uptime.yml` asks it every five minutes, and GitHub mails a failed
run to whoever last changed that file's schedule. Run it by hand from the *Actions* tab to see
that it reaches the site.

Every response of 500 or more is mailed to `ALERT_EMAIL`, once that is in `.env` beside the
three `MAIL_*` values and `docker compose up -d` has picked it up. The mail names the path, the
time and the `docker compose logs` command for the minutes around it. Each problem is mailed
once a day, and at most one mail goes out an hour: what comes in meanwhile waits for the next
one, which carries the first five whole and names the rest.

What breaks in a visitor's browser goes to the same address the same way: a script that threw,
with its stack (minified, so the message and the page say more than the line numbers), a page
React could not hydrate, and anything the content security policy refused. Every one of them is
in the log as `browser error` or `content security policy refused`. A hydration failure caused
by an extension's elements in the page — a password manager's button in the sign-in form — is
logged with their names in `foreign` and not mailed.

### Opening the site

It is closed to crawlers until `ALLOW_INDEXING=1` is in `.env`. Set `CONTROLLER_NAME` and
`CONTROLLER_ADDRESS` first: they are the name and postal address `/privacy` gives as the person
responsible for the data, and the page says nothing about it while either is empty. Then
`docker compose up -d` again picks all three up.

Visits are counted by Cloudflare Web Analytics once `CLOUDFLARE_ANALYTICS_TOKEN` is in `.env` —
the token from *Add a site* there, choosing the JS snippet since Caddy, not Cloudflare, sits in
front. Every page then carries the beacon, and `/privacy` gains the paragraph that says so.

### A small server

The site itself runs in well under 1 GB — the app, postgres and Caddy together take about 125 MB
idle, and the system and Docker the rest. Give a 1 GB box a swap file all the same, so that a
deploy, which briefly runs the migrations beside the app, slows down rather than gets killed:

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## Gotchas

| Symptom | Cause |
|---|---|
| `EADDRINUSE :::5550` | an old process is still listening |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL isn't running |
| `client password must be a string` | `PGPASSWORD` isn't set, and `default.cjs` names no password |
| `db-migrate` hangs on its spinner | the same thing — drizzle-kit doesn't report the failure |
| `403 MISSING_OR_NULL_ORIGIN` | better-auth needs an `Origin` header; `curl` and bare `fetch` don't send one |
| `npm run build` fails on working code | it starts with the linter — look further up the log |
| the server won't listen, or can't reach postgres, right after you set `NODE_ENV=production` | that switches the config to `production.cjs`, which expects the deployment's variables — unset, they give an undefined host and a `NaN` port |
| every page 500s with `Invalid context value provided to handleRequest` | `--conditions development` is missing — run through `npm start`, not bare `node` |
| a missing `build/server/index.js` | `SERVE_BUILD=1` without a build; run `npm run build` |
| `/practice` or `/race` never hands you a text | the catalogue is empty — run `npm run db-seed` |
| `import type { Route } from './+types/…'` cannot be resolved | run `npm run typecheck`, which regenerates `.react-router/types` first |
| page renders but typing does nothing | likely a hydration mismatch — check the browser console |
| the browser says the site can't be reached, and the log has said `listening` at some point | the process was restarted after that line, and a restart closes the port for as long as it takes Vite to come back up. Check the log for `Restarting` — nothing in `npm start` should be doing that any more |
| the first request takes a minute, and the log fills with `[react-router] Config saved` | react-router's watcher is pointed at too much — check that `appDirectory` in `react-router.config.ts` still says `app` |
| `vitest cannot start from c:\…`, or every test file failing at its first `describe` with `Cannot read properties of undefined (reading 'config')` | the current directory is spelled with a lowercase drive letter. Windows ignores the case and node does not, so vitest loads itself twice. Re-enter the directory as `C:\…` — in Git Bash, `cd /` and back |
| `EPERM: rmdir '.react-router/types/…'` | typegen could not clear its old tree, usually right after a route was renamed or removed and something still had the old `.d.ts` open. Stop the server, delete `.react-router`, start again |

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
