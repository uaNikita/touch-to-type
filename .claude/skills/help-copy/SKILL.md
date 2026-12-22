---
name: help-copy
description: The voice user-facing copy is written in here — the /help page, mode taglines, hints, empty states, notices. Warm, second person, honest, motivating without cheering; the reference is app/routes/help/English/index.tsx. Use whenever you write or edit a sentence a visitor reads rather than types, explain a feature on screen, word an empty state or a limitation — even when the request is just "add a line explaining X". It also carries how /help and /privacy are built: the section ids that are a contract with the mode names, the rail that lists them, and the rule that a column holding something about a person is a paragraph on /privacy.
---

# Help copy — write as the friend who already knows the app

This is about how it sounds, not how it is built. The voice is the one in
`app/routes/help/English/index.tsx`; when a rule below and that page disagree, the page wins and this
file is what needs updating.

## Core principle: a friend explaining, not a product describing itself

Somebody reading this is stuck, curious, or quietly deciding whether to keep going. Write the way
you would explain it sitting beside them — plain, second person, unhurried, and on their side.

They came to learn something hard. The job of every sentence is to leave them a little more
willing to try the next lesson than they were before it.

## Warm means exact

The friendliest thing you can do is be precise. Vagueness reads as an app that does not trust you
with how it works, and it is the first thing that makes someone stop believing the rest.

- **Every number is the real number** — the level, the threshold, the length, the count. Check the
  constant before writing the sentence.
- **Never round to sound friendly.** "A handful of letters" is warmer and useless; "five letters,
  e t a o i" is what somebody can actually hold on to.
- **Explain the mechanism, then what it means for them.** The rule, then the reassurance it earns:
  "so a single bad lesson bends the number without deciding it".

## Cheer is what to cut

**Cheer** is praise with nothing behind it — exclamation marks, "You've got this!", "amazing
progress", any sentence that would read the same on somebody else's app. Motivation here comes
from the mechanism being fair and said out loud, never from being congratulated.

The most encouraging line on the page is a plain statement of fact:

> That is not fast — it is about 24 words a minute. It is the pace of a finger that knows where
> it is going rather than eyes that went looking for the key.

## Take their side

The reader is never the problem. The app is doing work on their behalf, and the copy should say
so.

- **Absolve rather than instruct** where the app already handles it: "You don’t have to notice
  this. It just quietly follows you around."
- **When something is taken away, say what it gives back.** There is no Backspace — and "the
  letter waits until you land it", "nothing you press by accident becomes a mistake".
- **Name what is genuinely hard, once, and don’t soften it.** "Try not to look at your real
  keyboard. That is the whole trick, and it is the only part that is genuinely hard."
- **Give permission as readily as instruction.** "The honest advice: don’t read them every day.
  Type for a week, then look."

## Make the next step look worth taking

- **Turn a mechanism into an invitation** where it honestly is one: the three keyboard hints are
  "more or less the difficulty ladder of this app. Turn one off when you catch yourself not
  needing it any more."
- **Say why a choice was made for them**, so it reads as care rather than a missing feature:
  "choosing what to type is one more decision between you and typing."
- **Leave them pointed at a door.** Explaining a screen and stopping leaves somebody on the wrong
  page; every mode section ends with the way into it — "Start a lesson", "Open Practice", "Line
  up".
- **Close once, warmly, and only once**: "Now go and type something. See you at level 28."

## Say the limits out loud

Honesty is what buys the trust the rest of the page spends. Admit a limit where the reader meets
it, in its own breath, and don’t apologise twice:

> Make an account, and make it early. It takes an email address and nothing else — but for now
> it starts at level one, and what this browser has kept stays with the browser rather than
> moving across.

Never promise what the code cannot do. Prefer "for now" to silence — "English only for now" tells
somebody it is a gap in the app rather than a verdict on them.

## How it sounds

- **Second person, present tense.** Contract where you would say one — "don’t", "won’t", "can’t" —
  but "it is" and "you are" stay written out more often than not, which is what keeps the page
  from turning chatty.
- **No exclamation marks**, and no marketing adjectives: nothing here is powerful, seamless or
  intuitive.
- **Sentence case everywhere**, headings included: "Four things that are true everywhere".
- **Call things exactly what the screen calls them** — *Start game*, *Missed most*, Options — so
  the reader can go and find them.
- **One idea at a time.** Domain words stay precise: character, key, id.

## Show values, don't list them in a sentence

**A set of values the reader compares is drawn, not written out.** "Under 95% is worth working
on, 95% is good, 98% is excellent" is dry text, and nobody takes it in. Put the values under the
paragraph as a small figure — `routes/help/Bands` for a three-step scale, `ModeMap` for a shape.
The paragraph keeps what only a sentence can say: why the values are what they are, and what to
do about them. The user asked for this as a rule.

## Before finalizing — checklist

- [ ] Would somebody trying this at 11pm feel talked with, or talked at?
- [ ] Every number checked against the constant it came from?
- [ ] Any sentence that would read the same on someone else's app — cut?
- [ ] Is every limit admitted where the reader meets it, not further down?
- [ ] Any run of values in a sentence that should be a figure under it?
- [ ] Does it end somewhere they can act — and does it make them want to?

## The three pages written to be read

The voice above is how they sound; this is how they are built.

**`/guide` is how to practise, where `/help` is how the app works, and it is held to a stricter
rule than either: every claim is a study's.** It is also the short one, and the user asked for
that: each card is the advice and why it works better than the other way, in two to four lines
— no account of who ran a study or how, and no citations, since it is advice rather than a
paper. The studies are a comment at the top of the route module, one line per card, and a
figure on the page is the paper's own and changes only against it. The familiar advice is said only as far as the studies bear it out: a glance down is fine
while a reach is new, and a plateau is broken by pushing and by changing the method rather than
by slowing down.

**It is cards rather than prose, and has no rail**: eleven of them, an icon and a heading each,
in two columns under four kickers. Short advice laid out as a wall of text read as a wall of
text, and the user asked for it to look like something. **Its card ids are the `GuideSection`
type in `constants/guide.ts`**, not the route module, because the advice in `constants/tips.ts`
links into them through `why` and a component may not import a route. The page draws its cards
out of a `Record<GuideSection, Card>`, and each card names its group rather than a group listing
its cards — so an id without a card, a card left off the page, or advice linking to one that does
not exist, is a compile error. **Advice linked to a card has to agree with it**, and advice a
study contradicts is rewritten rather than linked. The footer, `/help` and that advice are the
ways in; the page ends with a lesson and a link back to `/help`.

**`/help` is where every rule a mode does not state on screen is written out**, which is what
lets a typing screen stay empty: `ModeHead` carries the only link to it and builds the target as
`/help#<mode>` — its id (`learn` · `practice` · `race`) rather than its name, which is a word in
the visitor's language. So `app/routes/help/`'s section ids (those three, plus `modes` · `basics` ·
`numbers` · `settings` · `stats` · `account`) are a contract with the modes rather than
decoration. Rename a section on one side only and the link still resolves — it just lands at the
top of the page. `components/Contents` is the rail down the side, and it
draws whatever list the page hands it — `sections` at the top of each language's body, beside the
markup it describes, and only kept in step with it by hand: a section added to one and not the
other is invisible in the rail.

**The page is written once per language, not translated key by key** — `English/`, `Russian/`
and `German/` beside the route module, which picks one by the url. Prose with links and figures
inside its sentences reads translated when it is cut into keys, and each language says things the
others need not: the russian and german pages put their own course first and give speed in
characters a minute — *Anschläge pro Minute* in german, which is how a german school counts it. What they share is the ids, and `Bands`, `ModeMap` and the mode taglines, which are
short strings under `help` in the message files. **A fact changed is a sentence to change in
each.** It is also the one
page written to be *read*: friendly rather than
terse, and every number in it (five letters at level one, 28 levels (z at 22), mastery at 85, a hundred touches a letter, half a second a reach, the exam's 95%, 100–200
characters a passage, 90% accuracy worth ~three quarters of the score) is the number
`constants/learn.ts`,
`constants/texts.ts` and `constants/metrics.ts` actually use, so a threshold changed there is a
sentence to change here. `#numbers` is the one section that is neither a mode nor a page — it is
where speed, accuracy, the score and practice's passage count are explained once for the two
modes that read them out, and where the reason practice has no score is written down.

**`/privacy` is the second page written to be read, and it is a reading of the schema.** What an
account carries is `server/schema.mts` and `server/authSchema.mts` said out loud, the three
cookies are `constants/cookies.ts`, and what a racer's screen shows of you is what `RacerView`
actually carries — so **a column that holds something about a person is a paragraph on that
page**, and adding one without touching it is how the page comes to be untrue. It is written per
language the way `/help` is (`English/`, `Russian/` and `German/` beside the route module), so that
paragraph is one to write in each; the date at its foot is `CHANGED` in the route module, written
once and formatted per language, so it cannot move in one and not the other. It is in the app's
own voice rather than a lawyer's for the same reason `/help` is, and it absorbs the one thing a
terms page would have said (an account used to attack the site gets closed) rather than being
two pages. The footer is the only link to it. **There is no *Terms* and no cookie banner, and
both are decisions**: all three cookies are what makes the app work, and consent is for the ones
that are not.

**`/help` and `/privacy` carry the rail, and both are one screen wide.** `/privacy` had a 72ch measure and
no contents until it had both: it is a list of answers, so the rail is also the list of
questions, and somebody who came to check one thing reads it before anything else.

That is also what `static/styles/components/_prose.scss` is for, and it now holds the frame as
well as the type: `.prose` is the heading sizes and the hairline over each section, and
`.prose-page` / `.prose-rail` are the two columns the contents ride in. The frame is there
rather than in either route's module because the two have to agree — the rail's floor width is
what keeps a narrow window squeezing the prose instead of losing the contents. What is left in
`routes/help/help.module.scss` is the mode blocks and the specimens, which are that page's own.
