---
name: visitor-settings
description: What a visitor can set and how each control behaves — the two /options tabs and what lives on each, ContextualSettings (the gear beside the line and the board) and why Escape closes it while an outside click does not, the whitespace pair, the four caret shapes and the smooth-movement mode, and the synthesised keystroke click. Use whenever you touch app/routes/options/, components/ContextualSettings, LineSettings, KeypadSettings, Segmented, Setting, utils/keySound.ts, the caret, or any user_settings field a control writes.
---

# Settings

How things are *drawn* is the `styling` skill; where a setting is stored and validated is the
`server` skill; the focus rules a panel beside the line has to respect are the `typing-loop`
skill. What follows is the controls themselves. When a rule here and `CLAUDE.md` disagree, say so
rather than guessing — one of the two is stale.

**`/options` has two tabs, one per thing there is to set.** `/options/keypad` is the keyboard —
the layout (`keyboard`) and how much the drawing of it gives away (`design` · `labels` ·
`fingerColours` · `nextKey` · `sound`); `/options/text` is the line (`font` · `weight` ·
`whitespace` + `whitespaceMark` · `caret` · `caretMovement`) **and the metronome**, which is
not about how the line looks but is the other thing set while typing, and had no other home
once its button left the bar. Both apply as they are pressed — they are settings, not a form, so there is
nothing to submit and `components/Segmented` is a group of buttons rather than a field. Each
page ends in the real component reading the real store, so a setting is seen rather than
described.

**The layout deliberately has no page of its own**, and `/options` redirects to
`/options/keypad`: which keys exist and how they are drawn are two halves of one question, and
split across two pages the gear beside the board could answer neither. Changing the layout is
the one setting here that reaches further than its own paint — it calls `getKeysFromKeyboard` and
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
keystroke anywhere is typing rather than dismissal (see [the `typing-loop` skill](../typing-loop/SKILL.md)). The
listener is attached only while the panel is open, so it can never take an Escape meant for
something else.

Both components therefore grew a column wrapper (`.wrap`, `.column`) carrying the width
and the air that used to be on the line and the board. That is what the gear is positioned
against, and it is why the panel opens inside the column rather than pushing the line out of
it.

**The gear sits at `left: 100%` of that column, which means the column may never scroll.** It is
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
