---
name: styling
description: How the app is drawn — SCSS modules vs global sheets, `_tokens.scss` as the only place a colour or a size is written down, the type and space scales and what decides rem/em/px, the three self-hosted faces and the generated `_fonts.scss`, the typing line's three reading modes and the caret shapes, the keypad's four treatments and the finger inks, and the stored theme. Use whenever you write or edit SCSS, add a colour/size/font/radius, touch `static/styles/**` or a `*.module.scss`, change how the line, the caret, the keyboard or a setting looks, or work on theming and dark mode.
---

# Styling and the design system

The conventions around this — which component to reach for, the icons rule, the `static/` ↔
`public/` split — are `CLAUDE.md`'s. What follows is only how things are drawn. When a rule here
and that file disagree, say so rather than guessing — one of the two is stale.

**Styling.** SCSS (`sass-embedded`), in two flavors distinguished by filename:
- `*.module.scss` → CSS modules. `import styles from './x.module.scss'`, then
  `className={styles.foo}`. Class names are `[name]__[local]___[hash:base64:5]`; the client
  and SSR builds hash identically, which is what makes hydration match — don't change
  `css.modules.generateScopedName` for one build only. There is no dynamic key into a module,
  and keep it that way: a key built at runtime is a class name no grep finds.
- plain `*.scss` (and `static/styles/**`) → global. Use `className` for these, `classnames`
  when conditional. Both appear on one element in places — the header's user menu is
  `` `drop-down__button ${styles.button}` ``.

`static/styles/` holds the global sheet. `main.scss` is the only entry point there and is a
plain `@use` manifest; every other file is a `_`-prefixed partial, and the `@use` order *is*
the cascade order. Sass requires `@use` before any rule, which is why the element styles live
in `_base.scss` rather than in the middle of that list. `_fonts.scss` is the one entry
whose position in that list means nothing — `@font-face` declares a face rather than painting
anything — and it is second only so that `tokens` stays first.

**The three faces are ours, and `_fonts.scss` is generated: `npm run fonts` (`scripts/fonts.mts`)
writes it and the seven woff2 files under `static/fonts/`.** Self-hosting buys one fewer
render-blocking request on an origin we do not control — Google's CDN costs a preconnect, a css
round trip and only then the font, and tells that origin who is reading. Three things about the
result are decisions, and the script's header carries all three: **one file per family and
subset with a weight *range*** (Google serves a variable woff2 clipped to the weights asked
for and hands the same file back for each of them, so `400 600` replaces three blocks and
Inter's 500 is interpolated rather than fetched); **only the subsets something renders** —
latin and cyrillic, plus greek for Inter alone, because the delta on `/statistic` is the one
greek character in the tree and `unicode-range` makes an unfetched subset free at runtime but
not in the repository; and **Google's ranges verbatim**, since they are what makes that true.
This is 330 kB of text faces the app draws every word with, which is a different thing from
the 2.6 MB an icon webfont would cost — that rule is about icons and still stands. A fourth face belongs in the script rather than beside it.

**`_tokens.scss` is the design system, and the only place a colour is written down.** It is
first in the manifest, and a literal hex anywhere else is a bug: it can only be right in one
of the two themes. There is exactly one exception and it is not a stylesheet —
`server/email-templates/theme.mts`, because an inbox resolves no custom property; see
[the `server` skill](../server/SKILL.md). The roles come from `design/touchtotype.css` — `--tt-bg` · `--tt-surface`
· `--tt-ink` · `--tt-ahead` · `--tt-chrome` · `--tt-muted` · `--tt-accent` · `--tt-accent-text` ·
`--tt-accent-tint` · `--tt-medal-gold` · `--tt-medal-silver` · `--tt-medal-bronze` ·
`--tt-racer-1…4` · `--tt-error` · `--tt-ok` · `--tt-track` · `--tt-raise` · `--tt-rule` ·
`--tt-key` · `--tt-shadow`, plus the fonts, the radii, the column width and a six-step space
scale.

**A theme is a base and a palette, and they are the two kinds of mixin in that file.** The
*palette* is the eight a theme is recognised by — `bg` · `surface` · `ink` · `chrome` · `muted` ·
`accent` · `error` · `ok`. The *base* (`light-base`, `dark-base`) is everything about a light or
a dark ground whatever palette stands on it: the keyboard, the charts, the racers, the medals,
the shadows — all checked against a ground rather than chosen for a palette — and the formulas
everything else that follows a palette is made with: `--tt-rule`, `--tt-key` and the scrollbar
are the ink at an alpha, the accent's text and tint and `--tt-track` / `--tt-raise` are a
`color-mix()` of two of the eight. A palette may override a formula, and ours do for the four
whose formula only lands within a step or two of the drawn value
(`light-palette`, `dark-palette`). **Those four are mixins of their own, `light-mixes` and
`dark-mixes`, which every other palette includes again**: its rule lands on the element ours has
already painted, so an overridden value left alone stays ours — a GitHub page had blue lines and
brown links. A new override moves its formula there, and the test fails until it does. **The accent is gold in both of ours and is called the
accent**, so that a palette with another one reads right; the first-place cup is
`--tt-medal-gold` rather than the accent for the same reason — it is a metal beside silver and
bronze, and must not turn blue with the caret.

Light is `:root` and `[data-theme='light']` (`light-base` + `light-palette`); dark is the `dark`
mixin, applied twice — under `[data-theme='dark']`, and under `[data-theme='system']` inside
`@media (prefers-color-scheme: dark)`.

**A visitor picks one palette for each theme, and ours is the default of both.** The others are
`$light-palettes` and `$dark-palettes` in the same file — GitHub, Catppuccin, Solarized and
Gruvbox in each, Dracula in the dark — each the editor theme's own colours mapped onto the eight,
plus `next`, the hue its next key glows in. They ride on `<html>` as `data-light-palette` and
`data-dark-palette` beside `data-theme`, so the stylesheet answers whichever theme is in force:
a light palette is one attribute and loses to the dark set at equal specificity, a dark one is
two and wins. **Where a theme's colour read too faintly it was moved in lightness and never in
hue**, and `constants/palettes.test.ts` compiles the file and holds every palette — ours too — to
7:1 for the ink, 4.5:1 for chrome, muted, error, ok and the accent at text size, 3:1 for the
accent and each chart fill, with the caret, the error and the next key kept apart. A new palette
is an entry in one of the two maps and a value in `SETTING_VALUES` (a migration, since a column
checks it), and the test says whether it may ship.

**What a palette decides beyond its eight is worked out, not written** — `follows()`, from the
ground and the accent: `--tt-board-shift` (how far its ground is from ours in lightness), the cap's
tint, the next key's hue, and `--tt-racer-turn`. **The keyboard follows the ground**: every board
colour is written through `board()` at the lightness it was drawn at on our ground and moved by
the shift, so a cap stands exactly as far off Dracula's lighter ground as off ours — without it
the dark caps sank into a lighter room. The racers turn with the accent so that no lane comes to
wear yours. The selectors are attributes rather than `:root` on purpose: the swatches on
`/settings/appearance` carry the same two attributes, so each is drawn in the palette it offers
by the real tokens.

Two of those are not flat colours: `--tt-shadow` is a whole `box-shadow` value (the modal, the
day picker, a drop-down), and `--tt-raise` is the selected capsule on a track. `--tt-ok` is the
one role that is ours rather than the design's — the hits/typos readout needs a green, and the
design only specifies the four states a *character* can be in.

**Two more are ours and neither is the design's either, because the design does not draw
scrollbars.** `--tt-scroll` is the thumb, and `--tt-color-scheme` is not a colour at all: it is
`light` or `dark`, and `html` in `_base.scss` reads it into `color-scheme`, which is what tells
the browser which of its own two palettes to draw the scrollbars, the native form controls and
the text caret with. A token rather than a `color-scheme` on each of the two theme selectors,
so the theme stays one set of names with two sets of values. It is also the floor: whatever else
is unsupported, the bar is at least the right colour.

**The bar itself is drawn twice, and the two blocks are exclusive rather than layered.**
`scrollbar-width: thin` + `scrollbar-color: var(--tt-scroll) transparent` is the standard pair,
and `::-webkit-scrollbar` beneath it is the same bar drawn by hand for chrome and safari, which
is the only way it answers the pointer at all — the standard pair has no selector for the thumb
alone, and `scrollbar-width` has three keywords and no length. **Where a browser has both, the
standard pair wins and the pseudo-elements are ignored outright** (a CSSWG resolution, shipped
in chrome 121), so the standard pair sits inside `@supports not selector(::-webkit-scrollbar)`
— unguarded on `html` it inherits into every scroller and silently switches the hover off
everywhere. Get that backwards and nothing below it runs, in any browser. Keep the two halves
looking alike; the cost of the second is an always-visible classic bar on a mac rather than the
overlay one.

The gutter is fixed at 14px and the **thumb** grows inside it — a transparent border with
`background-clip: padding-box`, 4px at rest and 2px under the pointer — so hovering changes a
border width rather than a width the page would reflow around. **It snaps, and there is
deliberately no `transition`**: nothing animates on a scrollbar pseudo-element in any
webkit-derived engine ([bug 104412](https://bugs.webkit.org/show_bug.cgi?id=104412), open since
2012), and the one way round it — painting the thumb in `currentColor` and transitioning the
scroller's own `color` — means a colour on `html` that anything outside `body`'s would inherit.
The thumb is an alpha over the ink so it is right on the ground and on a surface alike, and the
track is transparent because a groove would draw a border the layout does not have.

**A control's 1px line is an inset `box-shadow`, never a `border`** — the button, the field,
the checkbox and the radio, as `Segmented`'s chosen option always was. The shadow is drawn
inside the box and takes no room, so nothing moves when a state recolours it, and a state is
one shadow rather than a border colour and a width. The button's padding is a pixel larger to
stand where the border was. **The one border left is the disabled button's dash**, since a
shadow cannot be dashed — it gets the old padding back with it, so the box is the same size.
A panel (the day picker's popup, a drop-down) keeps its border: it is not a control.

**The type scale is the same rule for size.** Nine steps, `--tt-text-2xs` (11px) through
`--tt-text-4xl` (56px), declared in **rem from the 16px browser root** — so a visitor who has
set a larger default gets a larger interface, which a typing tutor of all things has no
business overriding. Every interface size comes from there; a literal `font-size: 22px` is as
much a bug as a literal hex.

**`--tt-space-1…6` is in rem for the same reason**: in px, the type
would grow with the visitor's font setting while the gaps around it stood still. What decides the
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
than the interface's. `--tt-line-size` is the number — 34px, or 27 and 43 under
`[data-line-size='small' | 'large']` on the line's column — and the line reads
`calc(var(--tt-line-size) * var(--tt-line-scale))`; see the reading modes below for what multiplies
it. The
keyboards keep their px sizes by the same decision: they are a drawing of a board rather than a
piece of text. Their colours are the system's, which is a separate question and answered the
other way.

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
  reads `calc(var(--tt-line-size) * var(--tt-line-scale))`. It is not the `font-size: 0.92em` it reads as for a
  mechanical reason: the attribute is on the column, and an `em` in the line's own `font-size`
  resolves against its **parent** — the column, at the document's 16px — not against the line.
- **`--tt-line-space: 1ch`.** The whitespace mark *replaces* the space rather than sitting under
  it (see `nodes` in `components/TypingText`), so the box standing in for it carries a width —
  0.34em, about what the two proportional faces advance a space by. On a grid that is wrong in
  the one place it shows, and `1ch` is the advance of `0`, which in a monospace face is the
  advance of everything: it is right for any mono face rather than measured out of this one.

Nothing else needed touching, and the one thing worth checking was the caret: it measures the
current character's own box rather than assuming an advance, so a fixed one makes it steadier
and not redundant — the box is still the character's and a line wrap still moves it. All four
cursor shapes draw on that box, which is why they line up in a mode nobody drew them against.

Three rules the design turns on, and each of them is why a token exists rather than a colour:

- **Gold is a line and a text colour, never a large fill.** The caret, a progress fill, an
  active underline, a focused outline. A button filled with it would be the biggest patch of
  colour on the page, which is why `.button` is drawn in ink.
- **The typing surface sits on the ground.** No border, no panel, no card behind it — what
  sets it apart is the column it is in and the size it is set at.
- **What is coming is the ink; what has been typed is `--tt-muted`.** The eye reads ahead of the
  caret, so the half still to be typed is the half worth the contrast, and what is behind it is
  a record rather than something to read. `--tt-muted` rather than `--tt-ahead`,
  which is the same colour in both themes but the wrong name: what is behind the
  caret is not ahead of anything. One rule for all three modes, since they share
  `components/TypingText`.

The keyboard (`keypad.module.scss`) is **outside the size system and inside the colour one** — its
px sizes are kept as drawn, because it is a drawing of a physical board rather than a piece of
text and has no business growing with a font setting. **It does shrink, whole, to fit its
column**: the board is 840px, and in a narrower column (a narrow window, the options page, /help)
a container query sets `zoom` on it in 50px steps — zoom rather than a transform, so the board
takes only the room it is drawn in, and the hands scale with it. Its colours are tokens like
everything else. That split matters for **`classic`**, the treatment that is that keyboard: `user.keypad.design`
picks between it and the design's three, and all four follow the theme now. Classic's own set is
**`--tt-cap-*`**, and what is its own there is the *cap* rather than the colours on it: each one is
a two-stop gradient rather than a wash, because it draws an *object* — a lit corner, a face
turning away from the light, a rolled edge, a skirt and a wall. The fingers are five hues of its own,
read outwards from the middle of the board — amber under the index fingers, then ochre, warm green,
jade, and a steel blue at the pinkies — so the colour says how far from the home position a key
is, and the edges, which are two solid columns of one colour, get the quietest end of the arc. All
five carry **one chroma**, taken from the weakest hue's srgb ceiling at that lightness rather than
each hue's own (0.078 light, 0.062 dark): srgb gives amber 0.078 where it gives green 0.191, so
painting each as loud as it can go makes a board where the middle finger shouts and the index does
not. **Red and violet are absent by construction** — they are the two states', and a finger
wearing either would argue with a mistyped key or with the key you are about to press. The dark
half is derived from the light one by a single translation in oklch, so every step inside the cap
keeps the size it has on paper and only the room moves — the one relationship that inverts is the
cap against its ground, since an object darker than a dark page sinks into it.

**The two states are the exception and are deliberately the loudest caps on the board**, which is
what the quiet fingers buy. They are classic's own violet and red rather than gold: gold is the
caret's, and the key you are about to press is not a piece of chrome. They also *leave* the cap's
lightness, and that is load-bearing rather than taste: hue is the first thing colour deficiency
takes away, so a state sitting on the ramp with the fingers separates by lightness or it does not
separate at all (ΔE 2.2 under deuteranopia at one lightness, 20.5 here). Being pressed stays
geometry: the cap goes down and whichever paint won keeps it, where the other three fill a pressed
key with ink. A state cap carries `--tt-cap-state-ink`, the dark type a bright cap wants — the
ink in the light theme, the ground in the dark one, which are the same thing said twice. Its key
labels otherwise inherit `--tt-ink` like every other treatment's; they were pinned to a literal
only while the caps themselves were.

**The finger inks are in `_tokens.scss` like every other colour, and every treatment now says the
same thing with them** — `--tt-fing-1…5` (a wash) with `--tt-fing-1…5-line` (the same hue at rule
weight), and `--tt-warm-1…4` / `--tt-cool-1…4` for the temperature treatment. **Five rather than
the design's four**, because the two index fingers carry a hue each: `classic` always drew them
apart, and the rest of the board agrees with it now rather than mirroring across the hands, so a
finger means one thing whichever treatment is on.

They are one arc read outwards from the middle of the board — amber, ochre, warm green, jade,
steel blue at the pinkies — and **red and indigo are absent from it by construction**: those are
the two states', and a finger wearing either would argue with a mistyped key or with the one you
are about to press. They are `oklch`, **all at one lightness and all at one chroma**, the latter
taken from the weakest hue's srgb ceiling at that lightness rather than each hue's own — at 0.94
amber has 0.032 where green has 0.142, so painting each as loud as it can go would make a board
where the middle finger shouts and the index does not. No finger is allowed to shout, because the
next key is. The temperature set is the one exception and varies by saturation rather than hue —
that is what makes the *hand* legible before the letter is read. Don't reach for a literal here
either; every set has a dark half.

**`--tt-next` · `--tt-next-text` · `--tt-next-tint` is the key you are about to press**, and it is
violet rather than the accent on all four treatments — our indigo at 265, or the violet a palette
is known by (Dracula's purple, Catppuccin's mauve), between 265 and 305. The accent is the
caret's: the board pointing at a key in the line's own colour made the two compete rather than
agree, and it is the one accent a visitor asked to be rid of here. It is still the app's
everywhere else — the caret, the header's underline, the logo, a focused field. Violet because it
is the one hue the fingers leave free besides the wrong key's red, and it only ever moves away
from the pinky's 222. The three weights follow the accent's own pattern because they do the same
three jobs: a rule, a label, and the wash behind them.

Four treatments over one geometry, all in `keypad.module.scss` and all painting the same board:
`classic` (the 3D cap), `plain` (no key at all — the letter stands on its finger's rule),
`wash` (one hue per finger, read outwards from the middle of the board) and `temperature` (left
hand warm, right hand cool — the one treatment whose vocabulary is its own, because it answers
*which hand* rather than which finger). Two things they share and neither is optional: **a state
outranks a finger**, so every treatment repeats, after the colour a finger set, whichever state
rules paint the same property the finger did — `wrong` and `next` in all four. `pressed` is not
among them: on `classic` it is geometry, and on the flat three it presses the key
in with an inset shadow instead of filling it, so the finger's colour stays underneath and the
board keeps its map mid-word. Filling it with `--tt-ink` would make the loudest thing on
the board the one state nobody is looking at — the eye is on the line, and what a keystroke has to
say is *that* it landed rather than where.

**Every state that matters carries two channels rather than one.** A mistyped key is red *and*
pressed in — sunk on `classic`, an inset shadow under the fill on `wash` and `temperature`, the
colour bleeding up off the rule on `plain`, which has no box to press. The next key is a colour
*and* an edge: its own ring inside the border on the flat three, the deepest cap on `classic`. A background from
`[data-finger]` and one from `.wrong` are the same specificity, and without the repeat a
mistyped key stays green. **The finger stays a `data-` attribute rather than becoming a class**
for that reason as much as any: it is data the component already carries, and leaving it out of
the module keeps those selectors readable next to the states beside them. And **the labels are hidden rather than
dropped**, since a key with no text in it is a key of a different width and the whole board
would move when the setting changed.

**The hands drawn over the board while the line is veiled (`components/Keypad/Hands`) are in the
board's pixels too**, and `outline.ts` beside them is their whole geometry: one left hand,
described as fingertips on the home keys and knuckles they hang from, and the right one its
reflection about x 387, where f and j meet. It is one path of cubics so the glass is one shape
with one contour, and the hands are deliberately nobody's in particular — a middling palm, a
moderate taper, smooth joints, no nails. **It is one `<svg>` and nothing else.** Its box is the
board and the wrists run past its bottom as overflow; clipped to that path, the box itself is the
glass, through a `backdrop-filter` on the svg — blurring what lies under a drawing is the one
thing svg cannot do inside itself. The blur stops at the box's edge, the board's bottom, and
the wrists fade below it through a mask inside the svg, since chromium ignores a css `mask-image`
on an element with a backdrop-filter. **The arrival fades the svg itself and never an ancestor**:
an ancestor below full opacity is where a backdrop-filter stops looking, and the glass then blurs
nothing until the fade is over. **Nothing is written on the glass**: while it is up the board
takes `.handsOn`, which lifts the labels of the eight keys under the fingertips (`data-home`)
above it, so the letter on a fingertip is the key's own label in every layout and goes with the
labels setting. Those keys are found by their place after Caps, as `homeIds` in `outline.ts` —
not by `row`, which english leaves off `;`. The lift is isolated to the board, so it never
climbs over an overlay above the page.

**The two index fingers' home keys carry the bump a real board has** — `bumpIds` beside
`homeIds`, so it is f and j on english and а and о on russian without either being named. It is
an element of its own (`Key` renders its children after the label) because classic's cap already
spends both pseudo-elements, and it is drawn raised rather than as a mark — lit along the top with
`--tt-bump-light`, shadowed underneath with `--tt-key-sunk` — since a real one is a ridge. Neither
is the label's colour, so it stays when the labels setting hides the letters. It is lifted above
the glass with the labels.

**The theme is `user.theme`, a stored preference like the keyboard.** That is what lets
`app/root.tsx` put `data-theme` on `<html>` as it renders — no flash, and no blocking script in
the head. The write goes through `processSetUserSettings`, so it lands in `tt_anonymous_state` for an
anonymous visitor and in `user_settings.theme` for a signed-in one; `ThemeSync` in `app/root.tsx`
is the dom write that keeps the attributes right after a switch, because `<html>` is above the
tree React re-renders. `components/Header/ThemeSwitch` is the control in the header — `Segmented`
with an icon per position, system · light · dark — and `/settings/appearance` has the same three
in words above the two palettes. `user.lightPalette` and `user.darkPalette` travel exactly the
way the theme does, as two more attributes on `<html>`.

**`system` is the third value and the default, and the browser decides it rather than the
server.** It follows the visitor's own light-or-dark setting, which no request carries, so the
server writes `data-theme="system"` and the media query in `_tokens.scss` picks the set before
the first paint — still no flash and no script. **Anything that must be right on the first paint
has to be decided in css for the same reason**: the switch can be drawn on the server because
it shows the *stored* value, never which colours that value came out as. A row that held `light`
before `system` existed keeps it, since nothing says whether it was chosen.

## Phones

**Two kinds of narrow, and they are different questions.** `static/styles/_keyboardless.scss` is
*a screen with nothing to type on* — no fine pointer anywhere, or a narrow screen that cannot
hover — and a module reaches it with `@use '<relative path>/static/styles/keyboardless' as *;`
and `@include keyboardless { … }` (there are no sass load paths, so the path is relative). It is
what swaps a typing page for `components/KeyboardNeeded`, lets `.layout` drop its 770px minimum,
cuts the header to the logo and the auth screen's air down. **A page that is only read reflows by
width instead**, at `@media (max-width: 47.99rem)`: a tablet without a trackpad is keyboardless
and still wide enough for /help's two columns. `CLAUDE.md` has why the swap is css.

## The auth screen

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
[the `server` skill](../server/SKILL.md) for the whole of what that turns on. The mock's Terms line has no
counterpart: there is no such page to link to, and what it would have said is a paragraph on
`/privacy` instead.
