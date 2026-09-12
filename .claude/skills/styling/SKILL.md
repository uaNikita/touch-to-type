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
  `css.modules.generateScopedName` for one build only. No dynamic key into a module is left:
  the last was `styles[dataMessage.ending]` in the flying-words game, and `Race` had one per
  transport icon, which then set `backgroundImage` inline instead and now renders the drawing
  itself — see [the `race-mode` skill](../race-mode/SKILL.md). Keep it that way: a key built at runtime
  is a class name no grep finds.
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
the 2.6 MB an icon webfont would cost — that rule is about icons and still stands. A fourth face belongs in the script rather than beside it.

**`_tokens.scss` is the design system, and the only place a colour is written down.** It is
first in the manifest, and a literal hex anywhere else is a bug: it can only be right in one
of the two themes. There is exactly one exception and it is not a stylesheet —
`server/email-templates/theme.mts`, because an inbox resolves no custom property; see
[the `server` skill](../server/SKILL.md). The roles come from `design/touchtotype.css` — `--tt-bg` · `--tt-surface`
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
