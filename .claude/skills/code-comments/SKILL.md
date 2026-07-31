---
name: code-comments
description: How to write code comments in this project — for humans, short, friendly, and only when they add something the code can't say. Use whenever you write, edit, or review a comment, decide whether a line needs one, or clean up noisy/stale comments in code you touch.
---

# Code comments — write for the next human

You own the comments in any file you touch. They're notes to the next human who reads this code —
often future you. Nothing in the build reads them; people do. So write them for people: short,
friendly, and only when they say something the code itself can't.

## Core principle: a comment earns its place or it goes

Good code already says *what* it does. A comment is worth writing only when it adds what the code
can't show on its own — usually the *why*. If a comment just repeats the line below it, drop it;
it's water that rots the moment the code changes.

Tighten or delete stale comments freely — don't leave water behind just because someone else
wrote it.

## Write one when it explains…

- **Why, not what** — the reason behind a choice that isn't obvious from the code.
- **A constraint or gotcha** the code can't reveal — "the server rewrites this URL during SSR",
  "must stay in sync with the Set paths in `utils/index.js`".
- **A road not taken** — why the obvious approach was rejected.
- **A pointer to context** that makes a strange choice make sense — a spec quirk, a bug it works
  around, a load-bearing typo like the `'endend'` race status.

This codebase has **no tests**. When a constraint isn't enforced anywhere, a one-line comment is
often the only thing standing between the next reader and a silent regression. That raises the
value of a real *why* — not the amount of commentary.

## Skip it when it's water

- Restating the code: `// increment counter` above `counter++`.
- Narrating the next line: `// create store`, `// loop over users`.
- Attribution or changelog: `// added by …`, `// fixed bug 123` — that's what git history is for.
- Commented-out code — delete it; it lives in version control.
- Ceremony doc-comments on self-explanatory functions (`@param name the name`).

## Language and formatting

- **English only**, even when the conversation around the work is in Russian. The whole codebase
  is English; a Russian comment is a fork in the road for the next reader.
- **Lowercase fragments** — matches what's already there: `// stop scrolling on space`, not
  `// Stop scrolling on space.`
- **`// text`, never `//text`** — airbnb's `spaced-comment` makes it a lint error.
- Domain words are precise here: **character** (a printable symbol), **key** (a physical key),
  **id** (`'Left Shift'` vs `'Right Shift'`). `readme.md` exists mainly to record this, and the
  keyboard code depends on the distinction. Using them loosely is worse than saying nothing.

## Style

- **Short.** One line is the default. Nobody reads a paragraph above a function.
- **Friendly and plain.** Write like you'd explain it to a teammate at your desk — not like a
  legal notice or a robot. Fragments are fine.
- **Present tense, active voice.** "Skips deleted rows", not "The deleted rows will be skipped".
- **Next to what it explains**, at the right altitude — explain the tricky block, not every line
  in it.
- **Match the surrounding code** — its density, tone, and comment style.

## Before / after

Water — the comment says exactly what the next line says:

```js
// create store
const store = createStore(
  reducer,
  Immutable.fromJS(mergedState),
  applyMiddleware(thunk),
);
```

Earns its place — the *why* is invisible in the call:

```js
// Immutable.Set doesn't survive the JSON round-trip through PRELOADED_STATE,
// so rebuild the sets listed in utils/index.js before the store is created.
initialState = convertListsToSets(Immutable.fromJS(initialState));
```

## Before finalizing

- [ ] Does it say something the code doesn't already? If no, delete it.
- [ ] Is it one line, or as close as the point allows?
- [ ] English, lowercase, space after `//`?
- [ ] Would a teammate reading it in six months thank you — or skim past it?
- [ ] No attribution, changelog, or commented-out code left behind.
