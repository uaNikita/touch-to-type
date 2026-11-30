---
name: statistic-page
description: The /statistic page — the two key lists that open it (missed most, slowest to reach) and the three rules behind them, the four Recharts bar charts, useChartColours and the colour-vision checks behind every fill, the loader-driven filter and postgres's odd from/to semantics, and rows.ts's arithmetic. Use whenever you touch app/routes/statistic/, rows.ts, server/queries/statistic.mts, a chart, a chart colour, the presses / press_confusions tables, or the statistic filter.
---

# Statistic page

The token set the colours come from is the `styling` skill; what a session row is and when one is
written is the `typing-loop` skill; the rest is `CLAUDE.md`'s. What follows is only this page.
When a rule here and that file disagree, say so rather than guessing — one of the two is stale.

**Charts** are Recharts, in `app/routes/statistic/index.tsx` and nowhere else. Four bar
charts; three of them share one session row each, since they all plot the same x axis. **A chart
takes its data as a prop** — don't reach for a library driven imperatively out of an effect, which
is what this replaced: refs, a constructor in `componentDidMount`, `.update()` on every filter
change, and instances that leaked for want of a `componentWillUnmount`.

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

`app/routes/statistic/rows.ts` is a plain module so that a test can reach the arithmetic without
a page. **Postgres owns the filter semantics**, and they are odd enough to be worth writing down:
`from` is strictly greater and tests the session's start, `to` tests its end against the end of
that day.

**The history may not go into the hydration payload** — that is every session ever typed with
every keystroke of each, on every render, which is the whole reason the summing is the
database's job. What does ride along is bounded and is not this page's: each mode's last 20 runs
as three counts apiece (`getRecentRuns`), which the arrows on the typing screen are read from.

The speed chart is in **wpm, through `wpmOf`** — the same sum the typing screen's tile does,
`− 1` included, since a saved session's clock starts on its first keystroke in every mode. The
per-key times *Slowest to reach* reads have no keystroke over five seconds in them and no first
keystroke of a run at zero: both are filled in with the key's own average before the session is
sent (the `typing-loop` skill has why).

`searchFrom` and `filterFrom` in that module are the two directions of the query string, and
they are both there so a test can hold them to each other rather than trusting them to agree.
**Don't fetch the rows from an effect**: that has to keep the answer beside the url it came from,
or a slow response is drawn against a newer axis. A loader has no such race, which is why there
is no `GET /api/statistic` — `POST` stays.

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

