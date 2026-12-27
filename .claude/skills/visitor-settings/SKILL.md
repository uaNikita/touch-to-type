---
name: visitor-settings
description: What a visitor can set and how each control behaves — the /settings tabs and what lives on each (the fourth, courses, is where a course starts over; the fifth is the account), ContextualSettings (the gear beside the line and the board) and why Escape closes it while an outside click does not, the whitespace pair, the four caret shapes and the smooth-movement mode, and the synthesised keystroke click. Use whenever you touch app/routes/settings/, components/ContextualSettings, LineSettings, KeypadSettings, Segmented, Setting, utils/keySound.ts, the caret, or any user_settings field a control writes.
---

# Settings

How things are *drawn* is the `styling` skill; where a setting is stored and validated is the
`server` skill; the focus rules a panel beside the line has to respect are the `typing-loop`
skill. What follows is the controls themselves. When a rule here and `CLAUDE.md` disagree, say so
rather than guessing — one of the two is stale.

**`/settings` has three tabs for the three things there are to set, and two more (below).** `/settings/keypad` is the keyboard —
the layout (`keyboard`), how much the drawing of it gives away (`design` · `labels` ·
`fingerColours` · `nextKey` · `board`) and what a keystroke sounds like (`sound` · `missSound` ·
`volume`); `/settings/text` is the line (`font` · `size` · `weight` ·
`whitespace` + `whitespaceMark` · `caret` · `caretMovement`) **and the metronome**, which is
not about how the line looks but is the other thing set while typing, and had no other home
once its button left the bar; `/settings/appearance` is what the whole page looks like (`theme`,
`speedUnit`, `lightPalette`, `darkPalette`). All apply as they are pressed — they are settings, not a form, so
there is nothing to submit and `components/Segmented` is a group of buttons rather than a field.
The first two pages end in the real component reading the real store, so a setting is seen
rather than described; the third needs no preview, because the page is one, and each palette's
swatch is drawn in that palette by carrying the attributes `<html>` does — the `styling` skill
says how.

**`/settings/courses` is the fourth tab, and it sets nothing.** It lists every course, how far
along it is, and *Start over* behind a confirming `Modal` — `processResetCourse` in the learn
module, `DELETE /api/learn/:language` for an account. It is the one place a level goes down, and
it is a tab rather than a link beside the lesson on purpose: a stray click there would cost weeks.
The `learn-and-practice` skill has what a reset takes and what it leaves.

**`/settings/account` is the fifth, and one tab for everybody.** With an account it is the avatar,
the name and the bio, the password, the other devices, and deleting the account; without one it
says that everything here lives in this browser alone and offers the way in. It is one tab rather
than a profile and an account because two of them would say the same thing to a visitor without
one, and a menu that changes on signing in is one more thing to learn. The avatars open in a
window of their own (`Modal`), since the sheet of them is longer than the rest of the page.
*Other devices* is better-auth's `revoke-other-sessions`: every `session` row but this browser's
is deleted, and the next request from any of the others is a 401. The menu under the avatar opens
the same tab. `/options/*` and `/settings/profile` are old addresses and redirect.

**`nextKey` is on or off, and on does not mean always lit.** A key the visitor already knows —
`isKnown` in `constants/learn.ts`: every unit it asks for at the threshold, and the space — waits
`HINT_DELAY_MS` (a second, twice `REACH_TARGET_MS`) after the last keystroke before the keypad
lights it, in every mode. That is fading guidance rather than a setting, on purpose: a hint that
never steps back is one the eyes keep leaning on, and a third value would be a column, a check
constraint and a choice nobody can make well for themselves. The keypad needs the character for
it, which is why `main` holds `charToType` beside the ids, and `sessionStatistic.lastAt` is the
keystroke clock because every mode stamps it through `addTouch`, a miss included.

**`board` is where the board is drawn, and Learn is not offered as a place to lose it**: a new
letter is shown on it. `everywhere` or `learn`, read by `Keypad` only where the mode passes
`hideable` — Practice and Race. **The gear stays when the board goes**, since the panel that put it
away would otherwise vanish under the hand that pressed it, and it is the way back.

**A miss is said on the line as well as on the board**, because the board may be away: the caret
goes red (`.caretMissed`) and stays so until the right key lands. `main.missed` is what says it —
`typeChar` sets it on every keystroke, and `setCharToType` clears it so that no run opens on the
last one's. It is a shape as well as a colour in all four carets, for the reason every state on the
board is.

**`speedUnit` is `locale` until somebody presses one of the two**, and the control never offers
`locale` itself: it shows the unit in force. `useFigures` (`components/Metrics/hints.tsx`) is the
one place it is resolved, and everything that draws a speed goes through it; the names are
`units.*` in the message files. Runs are kept in wpm whatever it says.

**The layout deliberately has no page of its own**, and `/settings` redirects to
`/settings/keypad`: which keys exist and how they are drawn are two halves of one question, and
split across two pages the gear beside the board could answer neither. Changing the layout is
the one setting here that reaches further than its own paint — it calls `getKeysFromKeyboard` and
`startNewLesson`, because the keys the whole app types against and the language a lesson is
spelled from both follow it.

**Neither of the first two pages owns its settings.** `components/LineSettings` and
`components/KeypadSettings` are the groups, and the pages are one of two ways in. (The appearance
tab's group is the page's own: a palette is chosen once rather than while typing, so it has no
gear, and the theme's other way in is the header's switch.) The other is the design's own:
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
keystroke anywhere is typing rather than dismissal (see [the `typing-loop` skill](../typing-loop/SKILL.md)). The
listener is attached only while the panel is open, so it can never take an Escape meant for
something else.

**Both groups are three columns, and a column is one question** — `Setting/Group` inside
`Setting/Grid`. The line's are the text, the caret and the metronome; the keyboard's are which
keyboard it is (layout, design), what it gives away (letters, finger colours, next key, on screen
at all) and how it sounds. They were one list flowing into two columns, where what stood beside
what was an accident of the order. A new setting goes into the group whose question it answers,
and the columns have no headings: each would repeat the title under it.

Both components therefore grew a column wrapper (`.wrap`, `.geared`) carrying the width
and the air around the line and the board, `--tt-col-width` in both, since three groups do not fit
in the 840px of the board. That is what the gear is positioned
against, and it is why the panel opens inside the column rather than pushing the line out of
it. The keyboard's gear still stands at the board's edge rather than the column's — `--gear-at`.

**The gear sits past the edge of its column, which means the column may never scroll.** It is
58px of content past the column's own right edge, so an `overflow-x` on the same box shows a
scrollbar at every window size and parks the gear off the end of it, reachable only by
scrolling — which is what the keyboard's column did until the scroller became a `.board` inside
it. Anything that has to scroll goes in a box of its own under the column; the column is the
gear's frame and nothing else.

**`whitespace` is what `hiddenChars` was**, renamed because the old name said the opposite of
what the value meant, and split from the mark it shows. Two fields rather than the design's
one three-way control, so that the control in `components/LineSettings` can put a chosen bar
back rather than a default bullet, and it saves through `processSetUserSettings` like every
other setting. It was an eye in the actions bar once, and the one preference that quietly
died with the tab.

**The caret is a layer of its own, laid over the character it is waiting on** — an empty span,
moved onto the character's box by a `transform` and drawn under the text. All four shapes paint
that layer, which is what lets the setting change nothing about the layout. **The layer is the
line's first child, and that is the point of it.** Anything at the caret's place in the text — a
margin with a padding to cancel it, an absolute element beside the character or inside it — cut
the text run there, lost the kerning across it, and moved the rest of the row by up to a third
of a pixel on every keystroke, which read as the whole line shaking. At the head of the line
there is nothing to cut. The shapes are borders and a background rather than shadows: the layer
stands at fractions of a pixel, where a shadow's edges bled into a faint frame. Only the
hairline blinks — the other three carry the letter on a patch of gold, and blinking one would
flash the character being read. The block's letter is the one thing the layer cannot paint, so
the character takes `--tt-bg` itself, and only once the layer is there to stand on.

**Both movements measure the character; smooth is the same layer with a transition.** The box
comes from `getBoundingClientRect` against the line — `offsetLeft` and friends round to whole
pixels — in a layout effect, because a frame late the caret would stand on the letter just
typed. It re-measures on every keystroke, on resize and after `document.fonts.ready`, which is
what keeps it right through a line wrap and the web font arriving. Smooth adds a 90 ms
transition, and the block's letter turns its colour over the same 90 ms: switched at once, it
went the page's colour while the gold was still on its way and blinked. A server render has no
caret at all — nothing to measure, and the line takes no keystroke before it hydrates. Jumping
is the default.

**The two keystroke sounds are synthesised** (`utils/keySound.ts`) — one oscillator per keystroke,
a 25 ms click for a hit and a 90 ms thud for a miss, built on the first press because a browser
will not start an audio context outside a gesture. Each has a switch of its own, so a visitor can
hear their misses alone, and both are off by default. Don't swap them for an `<audio>` element,
which cannot be retriggered before it has finished.

**There are two volumes and they sit beside what they change**: `keypad.volume` over the two
keystroke sounds, `metronome.volume` over the beat (`utils/beat.ts`). Per cent, 10 to 100 — no
zero, since silence is the switch's — and squared into a gain by `utils/volume.ts`. 50 is what the
click has always sounded like and 100 is what the beat has, which is why the defaults differ. A
slider plays its sound as it moves, or the settings page would be setting something unheard.
