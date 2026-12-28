---
name: typing-loop
description: How a keystroke becomes typing — the focusable TypingSurface and its veil, useTypingLoop's four-valued focus state and the `chrome` case, how time the surface was not listening is discounted from the clock, MAX_PRESS_MS, addTouch(expected, actual), typeChar and the keypad, and when a finished run is written as a session. Use whenever you touch components/TypingSurface, components/useTypingLoop.ts, components/TypingText, a mode's onType handler, main.sessionStatistic, addTouch, typeChar, processAddStatistic, or anything about focus, the caret's clock, keystroke timing or what counts as a hit.
---

# Typing loop

The store rules, the mode inventory and the styling this sits inside are `CLAUDE.md`'s. What
follows is only how a keystroke is turned into typing. When a rule here and that file disagree,
say so rather than guessing — one of the two is stale.

**A keystroke is only typing while the surface has focus, and there are no exceptions.**
`components/TypingSurface` is the box that rule lives in: it takes `onType`, `enabled`, a
`label` and a `className`, calls `useTypingLoop` for the props its `<div>` wears, and
draws the veil — *Click or press Enter to activate…* — over whatever it contains while it does
not hold focus. `components/TypingText` (Learn, Practice, Race) is the only box wearing it, and
it stays a component rather than markup inside the line: the split belongs to the focus rule
rather than to whoever wears it.

`useTypingLoop(onType, { enabled, label })` (`components/useTypingLoop.ts`) is that
component's insides and is called nowhere else. It returns `surfaceProps` — `ref`, `tabIndex`,
`role="application"` (every key belongs to the drill, which is what that role asks a screen
reader to assume), `onKeyDown`, `onFocus`, `onBlur` — and `veiled`. **Nothing is attached to the
dom**: the keystrokes arrive as React props on the element, which is what lets a class component
wear the surface as readily as a function one. It also zeroes the session statistic when the mode
unmounts, so a finished session's hits and typos don't follow the visitor into the next one.

**The clock is started by `addTouch`, on the first keystroke of a run, and may not move into the
loop.** The loop lives as long as its *mount*, and a mount outlives a run: practice zeroes the
statistic on every new passage, so a clock started once per mount would leave every passage after
the first with no `start` — and `sessionFrom` answers `null` for one of those, so it is written
nowhere, silently.

- **`onType` is what makes a box a surface.** Without one it is a drawing of one — the preview on
  `/settings/text` — and it carries no `tabIndex`, no role and no listeners.
- **`enabled` is whether it takes keystrokes yet**, and it stays focusable either way, so a
  countdown ending never moves the tab order under the visitor. Race is enabled between the
  countdown and its own finish, Learn and Practice always.
- **Every mode draws the veil, Race included, and there is no way to turn it off.** Leaving it out
  of Race to keep the lanes in view would hide a line that has quietly stopped taking keystrokes,
  which is the one thing a racer needs told. The way back belongs to the loop rather than to the
  veil — a click, or Enter.
- **`veilNote` is something to read on the veil, above the way back** — Learn and Practice pass a
  quote from `constants/quotes/`, in the page's language. It adds to the veil and never replaces it.
- **The veil also puts the hands on the keyboard.** `TypingSurface` sets `main.veiled` while it is
  up, and `components/Keypad` draws `Keypad/Hands` — the resting position on the home row — while it
  is set. The keypad is the surface's sibling rather than its child, which is why this goes through
  the store. Not while the keyboard's own settings panel is open: the hands would sit over the keys
  being restyled, so `ContextualSettings` reports `onToggle` and the keypad listens.
- **`'chrome'` is not only unveiled, it is typable, and it has to be both.** No veil while the focus
  is in the line's own settings panel is a promise that the line is still listening. So a character
  pressed in that panel types and brings the focus back with it — one keystroke through the document
  listener, and everything after it lands on the surface as usual, spaces included. **Enter and
  Space are left out**: they are how a keyboard reaches the buttons in that panel, and a key cannot
  belong to both. The keyboard's panel is a column away and is veiled rather than typable, which is
  the same rule read the other way round.
- **Being typable takes the focus**, whether that is the countdown or a lesson simply being on
  screen — opening one is the whole of asking to type. It is `focus({ preventScroll: true })`, or
  the browser drags the surface to the top of the window as the page settles.
- **`document` carries the two ways back that the surface itself cannot hear**, and one thing
  that is not typing: while `enabled` is false it stops Space from scrolling the page, since a
  racer who presses it before the gun would lose the line just as it opens. The Enter that focuses
  an idle surface back ignores Enter pressed on a control that answers to it (`a`, `button`, a
  field, `.drop-down`), and cannot leak into the lesson, since the surface has no focus at the
  moment it fires. The other is a character pressed while the focus is in the line's own
  settings — see the bullet below.
- **The veil is not in the server markup, and the loop's focus state is four-valued to keep it
  out.** `null` is a surface the focus has never been in, which is what every render is looking at,
  server or first client. `'chrome'` is the focus sitting in the gear or its panel, which
  `ContextualSettings` marks with `data-typing-chrome` and the loop reads off `relatedTarget`: those
  are the settings of the very line being typed. Only `'out'` draws the veil. **The mark is opt-in —
  `typingChrome`, passed by `TypingText` and by nothing else**: the keyboard's gear is a column away
  and takes the keystrokes with it as leaving for anything else does, and with the mark on every
  panel, opening it would stop the lesson answering with nothing on screen saying so.
  Learn's first hints (`routes/home/Tour`) write the mark themselves, so that the first character
  typed over one goes into the lesson. The loop asks the keystroke's target beside the state, since
  a page opened in a background tab is sent no focus events and the state is then still `null`.
- **The loop holds the element's only ref, and it is not an option** — nothing outside it
  measures the box.

**Time the surface was not listening is discounted from the clock, and the mechanism is a shift
rather than a pause.** `discountAwayTime(ms)` pushes `sessionStatistic.start` and its `lastAt`
forward by what the focus was away for, so `lastAt - start` and `now - lastAt` stay plain
subtraction and there is no paused state to get stuck in. The loop is the only thing that measures
it, off the blur that takes the focus out — and **`'chrome'` is deliberately not away**, since a
character pressed in the line's own settings types. Race's own clock is not touched by any of this:
it is `Race.startedAt` on the server, which is what stops a racer winning by minimising the window.

**Leaving the page is the one absence nothing can discount**, since the surface that would measure
it unmounts. So Learn and Practice put a half-typed run back to its first character as they
unmount (`startLessonOver`, `startPassageOver`) — the same text, from the beginning.

**There is one count of a run, and it is `main.sessionStatistic`.** The row it is filed as
(`sessionFrom`) and the figures the tiles read out (`runFrom`, both in `utils/session.ts`) are two
readings of it, and the server works a kept run out the same way (`getRecentRuns`). So whatever
replaces a run has to zero it: practice's `startPassage` always does, and learn's
`setCurrentLesson` does **only when the lesson it replaces had been begun**. Changing the layout in
the middle of a race deals a lesson too, and the typos every other racer sees are read off this
count.

Focus is the exact half of the question and not the whole of it: **a visitor who walks off without
touching the window blurs nothing.** What catches them is `MAX_PRESS_MS` in `store/slices/main.ts` —
five seconds, past which a gap is somebody who has stopped typing. Without it the whole of a pause
lands on the one character they stopped at, and holds the top of *Slowest to reach* on `/statistic`
for good.

**Such a keystroke is charged nothing rather than the ceiling, and so is the first of a run.** Five
seconds on one key would sink it as surely as ten minutes, and the first key has nothing to be timed
against. Both are counted and marked `untimed` on the press; `sessionFrom` (`utils/session.ts`) then
gives each the key's own average over its timed keystrokes — or the run's, if the key has none — and
drops the count before the session is sent. That keeps the server's `totalMs / (hits + typos)`
honest without a column for it.

**The excess comes off the clock as well**: `addTouch` measures the whole gap and hands everything
past the ceiling to `discountAwayTime`. One sentence then covers both halves — time nobody was
typing is not charged, whether the browser saw the focus leave or only saw the pause.

One consequence is worth stating: **`/statistic`'s duration chart measures how long somebody kept
typing rather than how long the page was open**, since `start` is what moves. A bar is one run
either way — a lesson or a passage.

**The loop reads `keydown` and `e.key`, and neither is negotiable.** `keypress` and `e.which` are
deprecated and report a code point rather than the character the visitor's layout produced — a dead
key, an IME and every non-latin layout have no honest answer for it. `'Enter'` is turned into `'\n'`
(a line break inside a text is stored that way), and a key that is not a character is left out:
Shift, Tab, the arrows, Backspace and Escape. A shortcut is not typing either — `meta`, or `ctrl`
without `alt`, since AltGr arrives as ctrl+alt on windows and does type — and nor is `e.repeat`: a
wrong key held for a second would count as thirty typos. **A character that is typing is kept from
the browser** (`keepFromBrowser`), whether or not the surface is enabled yet: space scrolls the
page, and firefox opens its quick find on `'` and `/` and takes the focus with it. Tab is not
swallowed: it leaves the surface like anywhere else, which is the veil, and Enter brings the visitor
back.

**Two keystrokes are turned away before the mode hears of them, and neither is a typo.** They are
about how a key was pressed rather than what the lesson asked for — the same kind of thing as a
repeat or a shortcut — which is why they are the loop's and not each mode's:

- **Caps Lock on refuses every character**, read off the keystroke itself through
  `getModifierState`. A digit let through would only make the next letter's refusal look random.
- **A character that takes Shift refuses the Shift on its own key's side** — `shiftFor` in
  `utils/index.ts`, the same pair `getIdsFromCharacter` lights. Which Shift is down is kept from
  each one's own keydown and keyup (`e.code`), since `shiftKey` says only that one is. No Shift
  seen going down — sticky keys, or one held since before the focus arrived — leaves nothing to
  judge, and the character types. The `'chrome'` path checks Caps Lock alone for that reason.

A refusal moves no clock and no tally. `notice` is what the surface writes over the line, in the
air the column leaves above it, until a keystroke types. `/help#basics` states both rules.

Each mode's typing area is the `index.tsx` of the route that answers it — `routes/home` for learn,
`routes/practice`, and `routes/race` — a function component in the first two. Whatever sits beside
one may not be called `Index`, for the reason `CLAUDE.md`'s [Routes and
types](../../../CLAUDE.md#routes-and-types) gives.

`typeChar` (in `store/slices/main.ts`) is the keypad primitive and nothing more: it
resolves the character to key ids, calls `pressKeys` (plus `pressWrongKeys` when its
second `wrong` argument is true) and unpresses both after 100 ms.

**What a keystroke means is the mode's own decision.** Each mode hands its own `onType` to the
surface — `useLearnActions().typeCharacter`, `usePracticeActions().typeCharacter`, or a handler
of its own in Race, which compares the character against the race's text itself. That action
decides hit or miss, advances the lesson or the text, tallies through `addTouch`, and calls
`typeChar(char, !hit)` for the keypad.

There is no stored "current mode" to read this off: the url already says where you are.

**`addTouch(expected, actual)` takes both characters**, and the order matters. `expected` is
what the lesson asked for and is what a typo is charged to; `actual` is what arrived and is only
half of a confusion pair. Charging the character that was *pressed* would leave the key nobody
can type looking clean and blame whichever neighbour turned up instead.

**A session is written when a run ends, and only then.** Each mode says which mode it is:
`processAddStatistic({ mode, textId })`. Practice writes at the last character of its text and
Learn at the end of each lesson, and **both zero the statistic immediately after**, so a row is
one run in either mode — which is what makes a lesson and a passage comparable as rates, even now
that a lesson grows past a passage's 100–200 in the later levels. **A Learn lesson whose kind is not `recorded`
(`constants/lessonKinds.ts` — combinations, today) is not written, and is zeroed all the
same**, or its keystrokes would ride into the next lesson's row.

A sitting kept as one session, upserted on `(user_id, started_at)`, would not work:
`discountAwayTime` pushes `start` forward past any pause over five seconds, the key moves with it,
and the next lesson **inserts a second row** carrying the whole sitting's presses over again.
**Anything keyed on `sessionStatistic.start` has to reckon with it moving.**

Race writes **from the client like the other two**, and not from `Race.end()`, which could not: the
server sees only the characters that were right, so it cannot answer for accuracy. It writes at
whichever comes first of this racer's own last character and the flag. **A run spans its own
keystrokes** — `sessionFrom` ends it at `sessionStatistic.lastAt` rather than at the moment it is
filed — because a racer who stopped dead and had the race called on them thirty seconds later did
not spend that half minute typing. **The two discounts cannot reach that time**: `MAX_PRESS_MS`
waits for the next keystroke and the focus rule for the focus coming back. `RaceOptions.textId` is
what carries the row down, through `RacerData`.

**Written only for a signed-in visitor**, unlike every other persisted thing. `/statistic` is behind
an account, so keeping an anonymous visitor's sessions would be collecting typing nobody is ever
shown.
