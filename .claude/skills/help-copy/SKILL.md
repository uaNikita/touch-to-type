---
name: help-copy
description: The voice user-facing copy is written in here — the /help page, mode taglines, hints, empty states, notices. Warm, second person, honest, motivating without cheering; the reference is app/routes/help/index.tsx. Use whenever you write or edit a sentence a visitor reads rather than types, explain a feature on screen, word an empty state or a limitation — even when the request is just "add a line explaining X".
---

# Help copy — write as the friend who already knows the app

This is about how it sounds, not how it is built. The voice is the one in
`app/routes/help/index.tsx`; when a rule below and that page disagree, the page wins and this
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

> Accuracy is what is being measured, and speed turns up on its own afterwards. It always does.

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
- **Close once, warmly, and only once**: "Now go and type something. See you at level 22."

## Say the limits out loud

Honesty is what buys the trust the rest of the page spends. Admit a limit where the reader meets
it, in its own breath, and don’t apologise twice:

> **Being straight with you: this mode is still being built.** There is one short text so far, a
> race is not yet recorded in your statistics, and the Laps tab is a placeholder. It works and it
> is good fun with a friend — just don’t count it as training yet.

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

## Before finalizing — checklist

- [ ] Would somebody trying this at 11pm feel talked with, or talked at?
- [ ] Every number checked against the constant it came from?
- [ ] Any sentence that would read the same on someone else's app — cut?
- [ ] Is every limit admitted where the reader meets it, not further down?
- [ ] Does it end somewhere they can act — and does it make them want to?
