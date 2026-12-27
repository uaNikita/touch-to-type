---
name: statistic-page
description: The /statistic page — the practice calendar over the filter (twelve weeks, no streak, local days out of quarter-hour slots), the two key lists under it (missed most, slowest to reach) and the three rules behind them, the four Recharts charts (two bar, two line), useChartColours and the colour-vision checks behind every fill, the loader-driven filter and postgres's odd from/to semantics, and rows.ts's arithmetic. Use whenever you touch app/routes/statistic/, rows.ts, server/queries/statistic.mts, a chart, a chart colour, the practice calendar, the presses / press_confusions tables, or the statistic filter.
---

# Statistic page

The token set the colours come from is the `styling` skill; what a session row is and when one is
written is the `typing-loop` skill; the rest is `CLAUDE.md`'s. What follows is only this page.
When a rule here and that file disagree, say so rather than guessing — one of the two is stale.

**Charts** are Recharts, in `app/routes/statistic/index.tsx` and nowhere else. Four charts;
three of them share one session row each, since they all plot the same x axis. **Over sessions
it is lines** (accuracy, speed per mode) — a trend is the question there. **Over categories it
is bars**: the characters chart stacks hits and typos, so a bar is every press of a character
and its red top the share missed; duration stays bars, being an amount per session. **A chart
takes its data as a prop** — don't reach for a library driven imperatively out of an effect: refs, a
constructor on mount, an update on every filter change, and instances that leak without a cleanup.

**Over the filter is the practice calendar, and it is the one thing on the page the filter does
not touch** — the last `CALENDAR_WEEKS` (12) weeks of everything, a square a day shaded by the
minutes typed, in `Calendar/` beside the page. Four decisions in it:

- **No streak, and nothing that counts days in a row.** A missed day costs nothing on this page;
  spaced practice beats the pressure to show up daily (the `/guide#sessions` card it links to).
  It says how many days and how long, and that is all.
- **A day is the visitor's own, and only the browser knows their midnight.** So postgres answers
  `getPracticeSlots` — the time typed per *quarter of an hour* (`date_bin`), which is the
  coarsest slot every zone in use lands on exactly, nepal's +5:45 included — and `calendarWeeks`
  in `rows.ts` folds them into local days. `calendarSince` asks two days wider than the grid,
  since the server cannot know where the grid's first midnight falls.
- **The server draws the grid empty and the browser fills it**, through a
  `useSyncExternalStore` whose server snapshot is false: 12×7 boxes and blank labels, in a
  grid that already has the width and height of the filled one, so nothing around it moves.
  **The months stand a cell apart** once it fills: `calendarColumns` in `rows.ts` gives a week
  with two months in it a column for each. Only the browser splits them, since the server's today
  may be another day and the boxes have to match at hydration. The week starts on the locale's own day
  (`weekStartsOn` from date-fns — Sunday in english, Monday in russian and german).
- **The shades are `--tt-heat-0…3`**: the duration chart's blue mixed with the ground in steps
  of lightness, the channel colour deficiency leaves alone, with the top step the chart fill
  itself. The steps are `CALENDAR_STEPS` (under 10 minutes, 10–30, 30 and more), and the legend
  beside the grid draws them, so the copy never lists them. The grid is `aria-hidden`; the
  sentence beside it is what a screen reader gets.

**Under the filter come two lists rather than a chart, and they are not one.** *Missed most* and
*Slowest to reach* are the only readers of `press_confusions` and `presses.total_ms`, and they
come before the charts because they are the one thing on the page that says what to work on next
rather than how it has been going. Deliberately **two orderings and no composite score**: a
single "weakness" number would have to weigh a typo against a hesitation, and nothing here knows
that exchange rate. `keyRows` / `missedKeys` / `slowestKeys` in `rows.ts` are the arithmetic, tested beside the
chart maths for the same reason it is, and the three rules they carry — a minimum sample, no
"100% accurate" entries, no zero timings — are commented beside the functions that hold them.

**The page is behind an account, and that is what decides where the data comes from.** The sums
come from the page's own **loader**, which calls `server/queries/statistic.mts` directly — the
filter lives in the query string, so changing one is a navigation and the rows arrive with it. It
replaces the history entry, so Back leaves the page: the filter's fields read the url once, as they
mount, and would not follow a step back through it.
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
`− 1` included, since a saved session's clock starts on its first keystroke in every mode. **The
rows stay in wpm in every locale**, and a visitor who reads characters a minute (by the
locale's `SPEED_UNIT` or their own `speedUnit`) gets them multiplied at the drawing, through the same `useFigures` the tile uses —
the line's `dataKey` is a function for that reason, and the heading names the unit. The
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
  hook is a `useSyncExternalStore` over a `MutationObserver` on `<html>`'s `data-theme` and over
  the system's own light-or-dark setting, which the `system` theme follows — that is what makes
  it a subscription rather than an effect that writes state — and what keeps it
  from depending on `ThemeSync` having run first. The stylesheet also keeps the height, which
  `ResponsiveContainer` needs from its parent or it measures zero and draws nothing.
- **The fills are the site's own inks**: ok's
  green and error's red for hits/typos, next's blue, the gold and a magenta for the modes. The
  check is simulated protanopia, deuteranopia and tritanopia (Machado 2009, full severity) with
  ΔE as CIEDE2000, and every fill clears 3:1 against its ground. Hits/typos separate by
  **ΔE 14.8 at worst** on the light ground; keep the legend all the same, and don't add a third
  series to those two charts without re-checking the separation.
- **The dark values are not the light ones lightened, and the reason is worth keeping.** Every
  pair clears deficient vision on *lightness* as much as on hue — held to one lightness, the
  learn blue and race magenta drop to ΔE 8.3 under protanopia. So each theme keeps a deliberate
  lightness spread, and the dark set flips it (hits and race go lighter than their partners):
  ΔE 14.4 for hits/typos and 14.2 for the three modes, every fill between 3:1 and 9:1 against
  the dark ground.
- **Bars are thin and square**, at most `BAR_WIDTH` (10px) — the way chartist drew them. A wide
  block of the same fill reads much louder; a cap rather than a fixed width lets a crowded axis
  narrow them.
- **The speed chart draws one series per mode**, which is why `SessionRow` carries
  `speed_<mode>` keys rather than a flat `speed` — recharts leaves a gap for an absent key, where
  a zero would claim the visitor typed that mode and scored nothing. `connectNulls` then joins
  one mode's sessions across the others'; the dot on every session is all a mode typed once
  gets. The reasoning is beside `SpeedByMode` in `rows.ts`. **Accuracy is a share, not the two
  counts** (which mostly said how long a session ran), and is left out for a session with no
  presses rather than plotted as the 100 `accuracyOf` answers for nothing typed. Duration is left mixed on purpose: it is a fact about the session
  rather than a rate, so combining modes does not distort it.
- **Its three fills were computed, not chosen**, and the check that produced them — all three
  pairs, under simulated colour-vision deficiency — is written out beside the tokens in
  `_tokens.scss`, along with what goes wrong if the lightness spread is lost. Green and red are absent because they already mean hits and
  typos above. Re-run the check before changing any of the three; do not reason about it by eye.
- Charts with one series deliberately have **no** legend: the heading names the series. The speed
  chart has one now, because three fills cannot introduce themselves.
- SSR renders the container and no marks, since there is nothing to measure server-side.
  A chart is therefore never part of the server markup, so don't rely on one being there —
  even now that a signed-in visitor's rows are in hand before the render starts.

