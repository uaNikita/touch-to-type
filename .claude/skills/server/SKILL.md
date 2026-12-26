---
name: server
description: How the server half works — the index.mts/app.mts split and the one module graph over a request, the middleware order and why better-auth must be first, the five security headers and the content security policy's nonce, the monitoring and the browser's error reports, the REST routers behind authenticate and rateLimit, the queries and the two schema files, APIError and the log module, nodemailer and the email templates, and the config package. Use whenever you touch anything under server/ — app.mts, index.mts, controllers/, queries/, schema.mts, authSchema.mts, auth.mts, errors.mts, reports.mts, email-templates/, config/, migrations/ — or app/entry.server.tsx, app/entry.client.tsx, a route loader that imports from server/, a script or a resource the policy refuses, or when a request 401s, 429s, 500s or stalls.
---

# Server

The architecture and conventions this half is built on are `CLAUDE.md`'s — the vite split, the
path-alias rule for `server/**`, the extension table, the SSR hydration chain. What follows is
only what is true of the server. When a rule here and that file disagree, say so rather than
guessing — one of the two is stale.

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
touches is on vite's side of the line: `trust proxy` → **`X-Request-Id`** →
`alertOnServerError` → `GET /health` → **better-auth** →
`express.json` → `express.urlencoded` → the cookies (`parseCookie`) → the security headers →
`X-Robots-Tag` → `server/reports.mts` → `server/controllers` → the 301 to a path's one spelling →
the react-router request handler → `server/errors.mts`. Express 5 ships body-parser as
`express.json`/`express.urlencoded`; don't add the standalone dependency back.

**The request id is first of everything**, so that better-auth's own requests carry one too. An
incoming `X-Request-Id` is honoured when it looks reasonable (`/^[\w.-]{1,128}$/`) and replaced
otherwise — it goes straight back out in a response header, so it is not a value to echo
unchecked. It lands on `res.locals.requestId`, and `errors.mts` puts it in the body of a 500 as
well: the same id is in the header the visitor saw and in the log line, which is what makes a
report of "it broke" findable.

**The two after it are the monitoring, and both say why in their headers.** `server/health.mts`
answers 200 or 503 with the names of the failed checks — postgres within three seconds, a tenth
of the disk free, and a dump in `monitoring.backupsDir` (`BACKUPS_DIR`, which `compose.yaml`
mounts read-only) under 26 hours old — and sits ahead of better-auth and the body parsers, which
a probe has no use for. `server/alerts.mts` mails `monitoring.alertTo` (`ALERT_EMAIL`) about any
response that *finished* at 500 or more, at most once an hour, with the path but never its query
string. **What comes in during that hour is named in a summary that goes out when it is up** —
on a timer, rather than riding on the next report, which may never come; and by subject rather
than as a count, the most frequent first, so a report somebody sends to take the hour cannot hide
the ones behind it. **A summary is not a full mail**: it neither restarts the hour nor marks what
it named as mailed, so a report it could only name goes out whole — stack and all — the next time
it comes; otherwise a steady trickle would be summaries for good. That makes it two mails an hour
at most, the full one and the summary behind it. It keeps a hundred different reports to name
twenty from and only counts the rest, since a 500's subject carries a path and nothing limits
those. Both are off while their variable is empty, which is the local state.

**`server/reports.mts` is the browser's half of the same mail**: `POST /api/client-error`, which
`app/entry.client.tsx` sends when a script throws, a promise is dropped, an error boundary
catches something or react redraws a page it could not hydrate, and `POST /api/csp-report`,
where the browser itself reports what the policy refused. Both are logged and go through
`mailBrowserReport` in `alerts.mts` — an hour apart like a 500, counted apart from them so one
kind cannot hold the other back, and the same report mailed once a day, since a browser error
that comes back on every page view would otherwise be a mail an hour for good. **For react's own
errors the page is part of what makes a report the same**: in a production build they are a
number and a link, so every hydration failure reads alike wherever it happened. Any other message
says what broke, and the same one on every page — a chunk a deploy removed — is one report. The
link's query is the one address left whole (see below), because its `args[]` are all that tells
one #418 from another. **An error react wraps is sent unwrapped**: a component that threw while
the page was being hydrated reaches `onRecoverableError` as #422 or #423 with the real error in
`cause`, and only #418 — markup react could not match — is looked at for an extension's
elements.

**A hydration failure is usually an extension's, and is then logged and never mailed.** A
password manager puts elements of its own into a form — Keeper's `<keeper-lock>` beside the
email field, found on the sign-in page — and if it gets there before react, react meets markup
it did not render and redraws the page. Nothing breaks for the visitor and nothing here can stop
it, so the browser looks for elements no part of this app renders (any custom element, and
LastPass's container) in the page as it arrived and again two seconds after the redraw, by
which time the extension has put its own back, and sends their names along. The page is the one
the error happened on, read at the time: a visitor who moved on within the two seconds is
reported without the second look, and one leaving the page sends the report as it goes.

They are ours and **not behind `authenticate`**, since a page breaks for an anonymous visitor as
readily, so every field is anybody's: checked for its type, cut to a length, and every address
in it — the stack's included, which names the page an inline script ran in — stripped of its
query, except react's error link. Two limiters stand in front: **30 a minute per sender**, whose
address is worked out the way better-auth works out its own (`clientIp`: the header, or the chain
walked from the right past `TRUSTED_PROXIES`) and never read off `req.ip`, which under `trust
proxy` is the leftmost address and so the client's to write. An entry of `TRUSTED_PROXIES` that is
not an address or a range is skipped with a warning rather than thrown on, since the list is read
as `app.mts` is imported and a typo would otherwise take every page down. The other limiter is
**60 a minute for the whole site**, since enough addresses would get past the first — that keeps
the 30 MB log a 500's mail points into from turning over in less than hours, at the price of real
reports refused while somebody floods it.
Three kinds of noise stop before the server: a dropped connection (fetchJSON has said so on
screen), a script from another origin, and the sixth report from one page; a policy report
about an extension's own script stops at the server, under either way a browser spells it.

That is what keeps one module graph over the request, which is what lets a route loader
`import` from `server/queries/` and reach the same connection pool the api routers use. The
sockets are the exception — they need the http server, so they stay on node's side, and
`server/database.mts` caches its pool on `globalThis` because of it: the module is evaluated
once per graph, and in development vite re-evaluates its half on every edit.

**The react-router handler renders every page.** `createRequestHandler` takes the build (the
virtual module in development, the bundle under `SERVE_BUILD`) and `getLoadContext`, which is
where the express request meets the route loaders — see
[SSR + state hydration flow](../../../CLAUDE.md#ssr--state-hydration-flow). There is no `renderToString` call of
ours and no html shell in a template literal.

`/robots.txt` is a **resource route** — `app/routes/robots-txt.ts`, a loader and no component —
driven by the `allowIndexing` config key. Its header says why it is a route rather than express
middleware, and why closed is the default in both config files. Nothing in `public/` shadows it.
`/sitemap.xml` is its sibling, `app/routes/sitemap-xml.ts`: six paths out of `PATHS` there,
made absolute with `publicUrl` and a 404 without one. It is served open or closed, and
`robots.txt` names it only once the site is open.

`X-Robots-Tag: noindex, nofollow` is set by one middleware in `app.mts`, whenever `allowIndexing`
is off or the path matches the `neverIndexed` pattern there, which is the only place that list is
written down — those stay closed even once the site opens, since they are personal pages or
carry a token. `robots.txt` only asks a crawler not to fetch; the header is what keeps a page out
of the index when someone links to it from outside. A 404 adds nothing on top: a crawler does not
index an error response, and a route that also set the header would append a second copy of it.

**Five security headers sit on the middleware above it**, hand-written rather than pulled in with
`helmet`, because there are five and each is a decision: `nosniff`; `X-Frame-Options: DENY` with
`frame-ancestors 'none'` beside it, since a typing surface in somebody else's frame is
clickjacking with every keystroke going to a drill the visitor cannot see; a referrer policy,
because `/verify` carries a token in its query; HSTS **only when `req.secure`** — set over
plain http it is a promise the deployment may not be able to keep, which is a site nobody can
reach; and the content security policy.

**The policy is built per response around a fresh nonce, and only in the built app** —
development sends `frame-ancestors 'none'` alone, since vite writes inline scripts and styles of
its own with no nonce on them. So a violation shows up only under `SERVE_BUILD`, and the way to
check one is a route-by-route walk in a real browser, listening for `securitypolicyviolation`
and watching the test server's log for the reports. What it allows, and why each line:

- **scripts: `'self'` and the nonce**, which is the part that buys something — react-router
  writes the loader data and the module imports into every page as inline scripts, and an
  injected one carries no nonce. The nonce rides from `app.mts` through the router context
  (`cspNonce` in `loadContext.mts`) to `app/entry.server.tsx`, which hands it to `<ServerRouter
  nonce>` — that puts it on `<Scripts>`, `<Links>` and `<ScrollRestoration>` by itself, so
  `root.tsx` passes none — and to react's own render option for what it streams.
- **styles: `'self' 'unsafe-inline'`**, deliberately: the server markup carries style
  attributes — recharts, the slider, the hands over the board — and a nonce cannot reach an
  attribute. A nonce added to `style-src` would switch `'unsafe-inline'` off and unstyle them.
- **the race socket's own origin beside `'self'`** in `connect-src`, out of `publicUrl`, because
  older safari does not count it; **Cloudflare's beacon and its endpoint** only while
  `analyticsToken` is set, the same condition that renders the beacon and the paragraph on
  `/privacy`.
- `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`, and a
  `report-uri` at `server/reports.mts`. No `img-src` or `font-src` of their own: the build
  inlines no `data:` url, so `default-src 'self'` covers both. Add one when the code asks.

`controllers/index.mts` mounts `notFound` from `errors.mts` under `/api` after the api router,
because what follows is the react-router handler, and without it an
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
- **`hydrateStore` clears `tt_anonymous_id` whenever the request carries a session**, and that
  is where it belongs rather than in a form: the email sign-in handler clears it itself through
  `clearAppData`, and a social sign-in or a verification link never passes through any handler
  of ours — it arrives as a fresh document request. Only when it is actually present, or every
  page a signed-in visitor loads would carry a pointless `Set-Cookie`. **`tt_anonymous_state` is
  not cleared there, only left out of the merge**: its levels are half of what the browser
  carries into the account (`POST /api/user/carry`, below), and the browser clears it once the
  account has answered.
- **`/settings/account` asks whether there is a password before offering to change one.** An
  account made through google has a `google` row in `account` and no `credential` one, so the
  form would ask for an old password that never existed and better-auth would refuse in its own
  wording. Its loader reads `auth.api.listUserAccounts` — and asks for the session itself first,
  because the layout's loader and this one run in parallel and a redirect thrown up there is not
  something this one can count on having happened yet. The same answer decides what deleting
  the account asks for: a password, or for a google account nothing — better-auth then wants a
  session opened within the last day instead, and refuses an older one with `SESSION_EXPIRED`.
- **Every form reading a better-auth answer goes through `showRefusal`**
  (`components/Form/setServerErrors.ts`), because better-auth refuses with `{ code, message }`
  rather than our `{ field: message }` map, and a form that looked only for `errors` stayed silent.
  Its message is english and written for a developer, so **a refusal is worded by its `code`**
  (`refusalOf`, over `refusals.*` in the message files), and a code not on that list gets the
  generic line rather than better-auth's own.
  **`PASSWORD_MIN_LENGTH` in `utils/validation.ts` is handed to better-auth too**, so the form's
  rule and the server's are one number.

**better-auth requires an `Origin` header** and answers `403 MISSING_OR_NULL_ORIGIN` without one
— its CSRF protection. A browser always sends it on a non-GET; `curl` and bare `fetch` do not, so
a script driving the API has to set it, and a test server has to run with a `publicUrl` matching
its own port or `baseURL` will not match what it sends.

The catch-all is `app.all('/{*splat}')`, not `app.all('*')`: express 5 parses routes with
path-to-regexp 8, where a bare `*` is a syntax error and a wildcard must be named. The braces
make the segment optional — `'/*splat'` alone matches every path **except** `/`.

REST routers, all under `/api` (`server/controllers/api/index.mts`):

| Mount | Routes |
|---|---|
| `/api/auth` | better-auth's own, mounted separately in `app.mts` — sign up/in/out, verify, reset, change password, delete account |
| `/api/user` | `GET` the hydration payload, `PATCH` the settings, `POST /carry` what a browser kept before the account existed — taken only where the account has no course row and settings still all at the default |
| `/api/learn` | `POST` one finished lesson's per-letter tally; answers with the recomputed progress. There is no `GET` — the progress rides down with the hydration payload |
| `/api/statistic` | `POST` a session. No `GET` — the statistic page's loader reads the rows out of `queries/statistic.mts` directly |

There is no `/api/text`: the practice catalogue is read through `queries/texts.mts` by a resource route, the way the statistic page's
loader reads its rows.

**Every one of ours sits behind `controllers/api/authenticate.mts`** — but for the two browser
reports above, which are mounted in `app.mts` rather than here — which asks better-auth for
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

It is **`express-rate-limit` configured**, not a counter of ours, because the counting is the
easy half. What the library is actually for is the store behind it, and an in-process counter is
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
The api's own types (`FetchResponse`, `RequestParams`, `ResponseData`) live there too.

The same module exports the two ways in: `getSessionUser(headers)` for express's node headers,
and `getSessionUserFromRequest(request)` for a loader, which is handed a web `Request` and so
already has them in the shape better-auth wants. Both go through one lookup.

The routers hold almost no logic. The queries live in `server/queries/` — `statistic.mts`,
`texts.mts`, `settings.mts`, `learn.mts`, `race.mts` — and each was written and checked against real rows
before anything routed to it. Two of them carry more than queries and say so in their own
headers: **`learn.mts`** is the only place the shared arithmetic in `constants/learn.ts` is
persisted, and **`settings.mts`** holds the two whitelists, which are the point of that module as
much as its queries — without them a settings request could write fields no form owns.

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
JSON. There is no framework validation error to normalize — the controllers validate what they
accept and postgres refuses the rest with a constraint.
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
lists at the top of `/statistic` and by nothing else — see [Statistic page](../../../CLAUDE.md#statistic-page).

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

Two messages, `emailVerification` and `passwordReset`, compiled **synchronously** at import
and both taking better-auth's `url` verbatim. Nothing mails a password.

**A message is written in the language of the page that asked for it, and the link is how it
knows.** better-auth puts the form's `callbackURL` into the `url` it hands the callback, and
every form passes a path in its own locale (`localePath`), so `localeOf` over that path is the
answer — no column, and nothing to read off the request. The words — subject, preheader, every
sentence, the footer — are `server/email-templates/words.mts`, one set per locale; the
templates are markup with holes in it. A form that asks for a mail without a `callbackURL`
gets english.

**The body is two files and the chrome is two more, and both axes are deliberate.**
`layout.{html,txt}` is the chrome — the mark, the hairline, the footer and the dark-theme
block — so that what is the same in every message is written once; `message.{html,txt}` is
what sits inside it, the same for both messages but for the verification's closing note. And
every message exists in **both** html and plain text, sent
together as `EmailContent`, because html alone is one more reason for a spam filter to hold
a transactional mail. The two halves are written rather than generated from one another, and
both read their sentences out of `words.mts`, so the wording cannot drift between them.

**`server/email-templates/theme.mts` is the one place in the tree allowed to hold a colour
outside `_tokens.scss`**, and the templates hold none: a mail client resolves no custom
property and sees no stylesheet of ours, so the tokens are copied out there as literals —
`light`, `dark` and the `font` stack — and handed to every template as data. **Don't put a hex in
a template**: that was forty-one of them and seven copies of the font stack across three files,
under a comment telling the next person to grep for them. Light is inline on the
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
`env.PUBLIC_URL`, `env.CLOUDFLARE_ANALYTICS_TOKEN` (the beacon `app/root.tsx` renders, which
stays off in development on purpose) and the `clientIp` pair (`env.CLIENT_IP_HEADER`, `env.TRUSTED_PROXIES`). Both are CommonJS because the `config` package `require`s them by name, and
both ports go through `Number()` there since `AppConfig` declares them as numbers. **`AppConfig`
declares no secret at all** — `database`, `mail`, `googleAuth`, `port`, `allowIndexing`,
`publicUrl`, `analyticsToken`, `controller`, `clientIp` and nothing else, with `mail`'s OAuth trio, `googleAuth`'s
pair and `controller`'s (`CONTROLLER_NAME`, `CONTROLLER_ADDRESS` — who `/privacy` names as
responsible for the data) read out of the environment inside `default.cjs` the way the database
credentials are;
the two real secrets (`PGPASSWORD`, `BETTER_AUTH_SECRET`) never enter the config
layer at all. What deploys it is `compose.yaml` on one server, which sets every one of
those names but the secrets — CLAUDE.md's `## Deployment` says why it is one server.
