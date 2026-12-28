---
name: learn-and-practice
description: The two single-player modes — Learn's letter-at-a-time progression (constants/learn.ts, its pure functions, mastery and the focus letters, how a lesson is generated in the browser while progress is decided on the server) and Practice's shipped catalogue (the texts table's three check constraints, pickText, the next.ts resource route), plus the metrics both read out and why the score does not travel. Use whenever you touch app/routes/home/, app/routes/practice/, constants/learn.ts, constants/metrics.ts, constants/texts.ts, utils/generateLearnLesson.ts, learnWords.json, server/queries/learn.mts, server/queries/texts.mts, server/seed/, or the learn_progress / learn_letters / texts tables.
---

# Learn and Practice

The typing loop these two hand their keystrokes to is the `typing-loop` skill; the store rules,
the mode inventory and the shared components are `CLAUDE.md`'s. What follows is only what is true
of these two modes. When a rule here and that file disagree, say so rather than guessing — one of
the two is stale.

## Learn mode

**`constants/learn.ts` is the whole of the progression, and both halves of the app run it.** The
courses, the initial group, the threshold, the recency weight, the confidence samples — and the
pure functions over them: `lettersForLevel`, `masteryOf`, `weakOf`, `applyLesson` and `rescore`
among them. Nothing else decides what a level unlocks or what a
score means.

**There is a course per language, `COURSES`, and each keeps its own progress.** A course is a
letter order — the alphabet by frequency, then capitals and the marks its prose sets — and the
functions that read one take a `LanguageName`. The layout's language (`languageOf` in
`constants/languages`) picks the course, so switching layouts switches courses and the other
waits where it was. The progress is `learn.progress` — a `ProgressByLanguage` — in the store and
the browser's own keeping (the levels in the cookie, the scores in local storage), and a `language` column in both learn tables, part of each primary key: the marks are
in every course, so a comma typed on one layout is not the other's comma.
That is deliberate: the server persists what `applyLesson` returns and the browser applies the
same call optimistically, so the letter caps recolour with the keystroke that finished the
lesson, and an anonymous visitor — who has no server to ask — gets the same arithmetic against
what their browser keeps.
Two implementations of these rules would be two implementations to keep in step. It is also why
`constants/learn.test.ts` exists: the rules are the one thing here worth pinning.

**Past the alphabet a course is capitals and marks, and they are letters to every rule here.**
English is `etaoin…z` then `⇧` (`CAPITALS`), `. , ' - ?` — 28 levels (`maxLevel`), z opening at
22 (`alphabetLevel`). Russian is `оеаин…ъё` then `⇧ , . - ?` — 34 levels, ё opening at 29: ё
last because it is the rarest in print, the comma before the full stop because russian sets
about two for every one, and no apostrophe, which russian neither uses nor has a key for.
German is `enris…q` then the same `⇧ , . - ?` — 31 levels, q opening at 26, the order counted
for the course (the comment over `COURSES` says over what). **Its nouns wait for `⇧`**: german
capitalises every one, so they live in `learnMarkedWords.ts` with their capital and turn up once
Shift opens, rather than being drilled misspelt in lowercase for twenty-six levels. A mark is scored, saved, unlocked and focused exactly as a
letter is, which is why nothing in `learn.ts` tells them apart; the one rule of their own is
`unitsOf`: **a capital is its letter and `⇧` at once, and a keystroke is tallied against each
separately** — the right key without Shift is the letter landed and Shift missed. Capitals are
one unit rather than twenty-six because the letter half is already scored, and Shift is one skill
whatever the letter. A unit is one code point, and `POST /api/learn` takes a tally only for a
unit of the course it names — a tab from before the courses names none, and is english's. Nothing typed
with Shift is timed (`reachTime`): two hands take longer than the target is set for.

**A saved score is worked out again as it is read.** `mastery` is stored — in `learn_letters`
and in the browser — and a lesson only recomputes the letters it carries, so without it a change to
`MASTERY_SAMPLES` or the threshold would stand letter by letter until each came round again. `rescore` runs at both doors a
saved progress comes in by, `getLearnProgress` and `decode` in `utils/anonymousState.ts`, so new rules are in
force from the next page. The column itself catches up at the next lesson, which upserts the
whole set.

**The next letter opens once no more than `WEAK_ALLOWED` (1) of the open ones are under
`MASTERY_THRESHOLD`, and that is all.** No keystroke quota. It was none, and then one slow letter
held the whole course while the lessons went over letters already known. With one allowed, two are
being learnt at a time; a lesson that clears both opens two. How much quicker that is depends on
how far two new letters slow each other down, which nobody has measured — the constant's comment
has the reasoning, and why it is not more. Opening them in batches was simulated
and dropped: a batch waits for its slowest letter, so it saves little and a new letter comes round
two to three times less often. **So the last level no longer means every letter is learnt** — one may
still be under the threshold when the last mark opens. The exam is what says the course is over.

**The course ends with an exam, and `isExamDue` is when**: the last level, every unit past the
threshold, and not passed yet. It is dealt in place of the next lesson — one of the language's
`learnExams`, whole, each written to carry every unit of its course, since random words once
left an exam without a j — over a board with no labels and no next key (`Keypad`'s `blank`), and
`examResult` judges the lesson's own tally: `EXAM_ACCURACY` and `EXAM_REACH_MS`. Passing sets
`finished` on the course, which nothing takes back but starting the course over (below), and
which changes nothing else: lessons go on.
Missing it costs nothing and has no rule of its own. The exam's tally scores like any lesson's, so
a letter it knocks under the threshold is drilled and the exam is due again after. The result
waits in `learn.exam` for `routes/home/Exam`, the card that says how it went. **What it cannot
tell is where the eyes were**, and `/help` says so.

**A letter's score is its accuracy times how readily it is reached** —
the time a timed reach takes against `REACH_TARGET_MS`, costing nothing under it and the score in
proportion over it. Speed is in it on purpose and was not always: a visitor who looks for every
key can type a lesson without one miss, so accuracy alone could not tell touch typing from
hunting, and the mode's goal is that finishing it means the former. Speed and accuracy are
separate skills, and of the two only speed is measured reliably (L. J. West, *Implications of
Research for Teaching Typewriting*, 1974). The target is a reach rather than a words-per-minute
figure because the same wpm means different things at level 3 and level 20.

**Only a clean reach inside a word is timed** — `reachTime` in `store/slices/modes/learn.ts`: a
letter landed at the first try, after another letter of the same word, with no pause past
`MAX_PRESS_MS`. A word's first letter also times reading the word (Logan & Crump's outer loop), a
retry after a miss times the recovery — which is what `lesson.missed` exists to say — and a kind
that is not `recorded` times nothing, since a drill flatters speed. A letter with no timed reach
yet is taken to be at the target (`reachOf`), so the first timings ease in, and a score saved
before speed counted keeps its value until its letter comes round.

Four numbers shape how a score behaves — **`RECENCY_WEIGHT`** (how much of a new lesson's
accuracy and reach replaces what came before), **`LESSON_EVIDENCE`** (how many touches a lesson
needs to move a letter by all of that, so one slip on a rare letter is one keystroke's worth),
**`MASTERY_SAMPLES`** (the confidence factor, so a letter typed correctly twice cannot unlock the
next level on the spot) and **`REACH_TARGET_MS`** (the reach that costs nothing).
`constants/learn.ts` holds the values and says beside each what it buys; don't copy the numbers
here, where they can only go stale.

**A level is meant to take work, and that was a decision.** With the confidence factor small
enough for one lesson to pass, the lesson that opens a letter — forty-odd touches of it — passed
it every time, so the next lesson opened another letter, and an accurate visitor went from level
2 to 22 in twenty-one lessons of nothing but combinations. The numbers in `learn.ts` are set,
by simulating the climb, so that a letter typed clean takes about five lessons from opening to passing, rare or common,
and the whole course about eighty in english and ninety in russian — if letters learnt
together do not slow each other down. A learner who starts each
letter slow and missing one key in four, and settles at one in twenty-five, takes about twice
that. One letter that never gets near the threshold no longer stalls the course; two do, which is
the threshold doing its job.

**A letter opening is marked by a card** — `routes/home/NewLetter`, a modal with the letter as a
cap, where it sits on the board, the finger that reaches it and a few words it brings. It is a
greeting card rather than a postcard on purpose: stamps and postmarks were tried and dropped. The
board is drawn from `main.keys`, so it is whichever layout is active rather than a drawing. It
**watches the level rather than being told by `processFinishLesson`**, in component state, and
that is safe only because of where a level can move while `/` is mounted: a finished lesson is
the one thing that raises it. Signing in and out happen on pages of their own, and the card
mounts afresh at whatever level it finds; a fall (a 401 wiping the store) sends nothing. Put a
second way of raising the level on this page and the card needs telling instead. The level it
watches is the active course's, and the layout *can* change on this page — the keyboard's gear —
so it watches the language beside it: a switch is another course's level rather than a rise, and
opens nothing. The words on it are the card's own pick and nothing the lesson generator promises.

**A level is never taken back.** Mastery moves in both directions, which is the point of
weighting recent lessons; a letter slipping under the threshold should mean the next lessons
drill it, not that the letter it unlocked disappears from under the visitor. `applyLesson` only
ever raises the level.

**The one way down is the visitor's own: *Start over* on `/settings/courses`.** It takes one
course back to level 1 with no letter scores and `finished` cleared, and leaves the statistic and
`history` alone — they are a record of what was typed. For an account it is
`resetLearnCourse` (`DELETE /api/learn/:language`), which **keeps the course's row at level 1
rather than deleting it**: a course with no row is one `carryLearnProgress` would fill from the
next browser still holding an old copy. Unlike a lesson it is not applied ahead of the server,
since a reset the server refused would leave the page and the account disagreeing until a reload.
If the course is the active one, the lesson in hand is dealt again.

**A first visit is shown round, in two parts** — `routes/home/Tour`: the page dims, one thing stays
lit, and the light slides to the next. Two hints come before the first keystroke (the line, and
the fingers over the board) and three when the first lesson ends (the figures, the letters, the
gear), since until then the figures are dashes and the caps empty. `isNewcomer` in
`store/slices/modes/learn.ts` says who is new, out of what the store already holds, and `tt_tour` in
local storage counts the parts gone through, so there is no column behind it. **Skip and Escape
end both parts; a character typed ends the first and is typed into the lesson**, which works
because the card is marked `data-typing-chrome` like the line's own settings. The second part takes
no character: it comes up under hands still typing, which is also why the focus is the card's and
not its button's — a Space would press it — and why the tour hears Enter for itself. Somebody who
arrives with a lesson behind them has `tt_tour` written as done, or a sign-out would make them new
again. While a hint is up no toast is said, and what
each one points at is a `data-tour` on the element — a new hint is an entry in `PARTS`, a target
and its words in every locale.

**A piece of advice sits level with the mode's name**, a different one every lesson, as
`ModeHead`'s `aside` (`routes/home/Advice`). **It is out of the flow, and that is the point of
it** — the advice runs from two lines to four, and in the flow every extra line pushed the line
being typed down: pinned to the
top of the name's row, a longer one hangs into the empty room on the right of the figures and
nothing moves. Below 64rem the figures reach that room, so there it goes back into the row. `constants/tips.ts`
holds it, in the order a first visit meets it — the ids and the links, with the words under
`advice.items` in the message files, so a piece of advice is the same one in every language. Advice a study backs carries `why`, a section of
`/guide`, and ends on a link there — see the `help-copy` skill for what that page promises. `learn.tip` is the count, and an account does
not persist it: until a lesson is finished this sitting, `tipFor` takes the letters landed so far
over about what a lesson holds, which is roughly the lessons finished, and then counts one per
lesson. So a first visit opens on the first piece of advice, a returning one picks up about
where it left off — now and then one either side — and nothing comes round again until
everything else has. A stored count would be exact, and would cost a column and a line on
`/privacy`; one either side was judged not worth that. **An anonymous visitor's count is in the
cookie all the same**, because their scores are not: the render cannot see them, and opened every
sitting on the first piece of advice. It is not a live region, because one that changes every lesson would be
read out every lesson.

**A quote is on the veil, in Practice as well**, through `TypingText`'s `veilNote` — a visitor
who has stepped away from the line is the one with a moment to read. The quotes are a second
list, walked by the same count, and only quotes whose authors are on record for them — one
list per language in `constants/quotes/`, since a line is kept only in a form its readers can
trust, so the russian list is shorter than the english one. Practice keeps no count
of its own: it reads `tipFor(learn)` plus the passages finished this sitting.

**Lessons are generated in the browser, and progress is decided on the server.** That split is
the architecture: a lesson is a rendering decision and needs no round trip, while what a lesson
was *worth* is a conclusion, and a conclusion the client draws is a conclusion the client can
invent. So `POST /api/learn` accepts only what the browser counted — one entry per letter, how
often it was asked for, how often it was missed and how long the timed reaches took — and
answers with the progress that produced. It will not accept a level or a score, and
`exam: true` says only which lesson this was: whether it was due and passed is worked out there.
**The one door a level comes in by from the browser is `POST /api/user/carry`**, once, into a
course the account has not started: an anonymous visitor's progress was worked out in the
browser anyway, and `keptCourse` checks the copy (`CLAUDE.md`'s hydration section has the rest).

**`utils/generateLearnLesson.ts` gives every focus letter as much of a lesson as all the learnt
ones together.** The focus letters are `weakOf`: every open one under the threshold, whatever
holds it there — misses, slow reaches, or only too few touches yet. Each has a pool of the pieces
that carry it, the pieces that carry none are one more, and a draw is as likely from any of them:
one focus letter gets half the lesson, two a third each. Pools rather than weights, because
weighting gave q about three words a lesson against n's twenty, since seventeen words carry q and
two hundred carry n. **And the share is even rather than the weakest's alone**, which it was: a
letter typed clean but at 70 of its hundred touches then turned up about once a lesson, waiting
behind the one being missed. Each pool is drawn without replacement while anything is left in it.
A combinations lesson shares its joins out the same way, by taking turns, with a rare letter's
joins taken from the words the way the opening lesson's are. **A focus letter in no join — a full
stop, a comma, a question mark, or a capital before the words spelled with one are open — waits
for a lesson of words, and does not keep the others' joins back.** Only when every focus letter is
one of those is a combinations lesson dealt as words instead.

**A lesson is one of the kinds in `constants/lessonKinds.ts`, and three of them are drawn: words,
combinations and prose.** Each lesson draws its kind at random by `share`, among the kinds whose
`needs` are open: about one lesson in three is combinations until prose joins, in no fixed order — random rather than a rhythm was
a decision, not an oversight. The lesson after a letter opens is always `OPENING_KIND`, built only out of joins
that carry the new letter. A combination lesson is each join typed `COMBINATION_REPEATS` (4) times
running, over few enough joins that each comes round at least `COMBINATION_ROUNDS` (2) times —
short runs that return rather than one of ten, for the reasons beside the constants. They are laid
out in shuffled rounds (`inRounds`) rather than drawn one by one like words, which left some joins
with a single run and gave others six. The joins come from two sources, both cut to the unlocked letters: the language's
`learnCombinations` (Norvig's fifty commonest bigrams and trigrams, a list because the word list
has no counts — russian has no such count to cite, so it takes the fifty and fifty runs its word
list carries most often, the weaker measure) and the layout's one-finger pairs, which are worked out from `finger`/`hand` and
kept only where real words contain them. Adding a kind is an entry in `LESSON_KINDS` and a
generator in the `GENERATORS` table, which is typed over the kind names, so one without the
other does not compile.

**Prose is the words lesson's connected half, near the end of the course** — it `needs` capitals
and the full stop, so it starts at level 24 in english, 32 in russian and 29 in german, and then two lessons in
five are prose, two words and one combinations. A lesson is a few of `learnPassages`
(`constants/languages/<lang>/learnTexts.ts`), one thought in a line or two each, drawn by weak
letter and focus the way words are — which is why they are short passages rather than one text a
lesson, and why they are grouped by the mark they bring in. None comes twice in a lesson or in two
running. Words stay because a passage holds a new mark about once, where half of a lesson of
words carries it: simulated, prose adds about six lessons to the english course and five to the
russian. **It is not the practice catalogue**, which is the server's and whose russian has
neither a hyphen nor a question mark.

**A kind that is not `recorded` scores its letters and nothing else.** Its tally goes to
`POST /api/learn` like any lesson. It does not join `history`, so the arrow ignores it, and it is
not written to `typing_sessions`. The reason is that a drill flatters speed — `ed ed ed` comes
quicker than words — so, mixed in at random, it would move the arrow and `/statistic` with no
change in the typing. The tiles read the lesson out of `learn.offRecord` with no arrow, until a
recorded one finishes. A kind that is `announced` has a line said as one opens — `lessonNotes.<kind>` in
`constants/i18n`, through the global message toast — one line naming the lesson, since a toast is glanced at. A combinations lesson's toast draws the
lesson's own first join as keycaps pressed in turn (`GlobalMessages/Message/Join`) where the others
have the megaphone. The lesson right after a
letter opens says nothing: the `NewLetter` card is up then, and a toast under it was one
announcement too many. The page says it rather than the store, because every document request builds a lesson and only
`/` should speak for it.

**A lesson fills `linesFor(level, language)` lines of `LINE_CHARS` (63): two at first, one more for each
third of the alphabet, and five once the marks open.** 63 is what a line holds in the mono face
at a desktop window. The number is counted rather than measured off the page — a decision:
a lesson is one size at every width, at the price of anything from one and a half to two and a
half lines per two at another width or in another face. `fill` wraps the way the line does (at
a space, the space kept at the end of the line), so no lesson spills past its last line, and a
piece that no longer fits is set aside so a shorter one can take the room left. An early level
runs its pool dry well inside one lesson, which is what the refill exists for.

**It grows because a lesson of two lines got shorter as the typing got faster** — two and a half
minutes at level one, under one by the marks — which is the wrong way round: stamina is built by
runs that lengthen (West, 1974). Five lines is about two minutes at the pace a visitor has by
then. What that costs is the score: `scoreOf` multiplies by the words, so **`lessonMetrics`
counts two lines' worth at most**, and the score and its arrow still compare from level one to
the last. A lesson's row in `typing_sessions` is not the size of a practice passage; speed and
accuracy are rates and do not mind, and the duration chart is
about stamina, which is the point.

**The vocabulary is `constants/languages/<lang>/learnWords.json`**, letters only: ~630 common
english words, ~1,500 russian ones and ~2,650 german ones — the german without its nouns, which
are marked words (above). russian's are more because it spells one word many ways — `дом`,
`дома`, `доме` — and a lesson needs the forms as much as the words. The russian list writes ё
wherever it belongs, so `ещё` and `её` wait for ё's level rather than appearing early as `еще`.
Level one has only a dozen or so words in english and russian (`e t a o i` and `о е а и н` spell
very little; german's `e n r i s` spells forty-odd),
and that is the floor of the design rather than a gap in the list. **Adding a language means a
layout with a key for every unit, a word list, passages and exams, and a course**; `CLAUDE.md`'s Language data lists
the places.

**The marks reach a lesson two ways, by where they sit in a word.** The apostrophe and the hyphen
are inside one, so they come with words of their own — `learnMarkedWords.ts`, contractions and
compounds, drawn through the same unit filter so `don't` turns up once `'` is open and `I'm`
once `⇧` is too. Capitals, the full stop, the comma and the question mark sit on a word, so
`fill` takes a `decorate` hook and `dresser` puts them on as each word is placed: a capital at a
sentence's start and now and then besides, one end mark at most. `DRESSING` holds their base
rates per language — russian twice the commas for the same full stops, as its prose sets them —
and a focus mark goes on as many of the words as a focus letter would be in. It has no words of
its own, which is why the word pool is not split for it. A lesson opening one of those four has no joins to drill, so it falls back to words.

**The metrics panel reports the last finished lesson, not a live reading** — speed, accuracy
and a score, each with an arrow for the trend. A lesson is the unit of work in this
mode, so it is the unit worth comparing; a live score would climb through the lesson and its
arrow would say nothing until the end. **Speed is kept in wpm and read out in the locale's unit**,
unless the visitor has picked one (`user.speedUnit`, the `visitor-settings` skill):
characters a minute in russian (`SPEED_UNIT` in `constants/i18n`, wpm × `CHARS_PER_WORD`), since
that is what russian tutors show and wpm would read as a fifth of the visitor's speed. The hint
under the tile then drops its ÷ 5, and the score's sum says its speed is зн/мин ÷ 5.

**Finished runs are kept as `history`, oldest first and at most `HISTORY_RUNS` (20)**; the tiles
read the last one and `trendOf` reads the arrow off the rest. **The arrow is a trend rather than
a delta against the run before**, because one run against one is mostly noise — speed wobbles by
a word between lessons for nothing. It sets the latest runs against as many before them, three a
side at the least and ten at the most, and pools each stretch (every key over every second)
rather than averaging runs, so a short run cannot count as much as a long one; the score has
nothing to pool and is averaged. **A signed-in visitor's history arrives with the page**:
`hydrationPayload` reads each mode's last 20 out of `typing_sessions` (`getRecentRuns` in
`server/queries/statistic.mts`) as raw counts, and `metricsOf` turns them into figures in the
browser, so the arithmetic is in one place. An anonymous visitor's starts with the sitting —
twenty runs did not fit in the cookie, and local storage, which they would fit in, has not
been given them.

The mode's own `run` counter is what those figures come from, and it exists because the session
statistic cannot answer for one lesson: `main.sessionStatistic.start` spans the whole sitting on
purpose, since that is what one `typing_sessions` row is. `run` counts every keystroke including
spaces, where the mastery tally is letters only.

`components/TypingActions` takes a `statistic` node for this, and it is required. Race renders no bar at all. The drawing is `components/Metrics` and the three tiles
are `routes/home/Metrics`'s — practice passes its own to the same component.

**The arithmetic is `constants/metrics.ts`**, not `constants/learn.ts`, and the split is what it
says: `metricsOf` is about keystrokes and a clock, which is the same question whatever produced
the characters, where everything in `learn.ts` is about what a lesson *unlocked*. The score is
the one figure that does not travel — see [Practice mode](#practice-mode) for why.

**Speed counts only the keystrokes that landed**, which is what every other tutor's headline
number counts: `typed` grows on a miss too, and counting it credits a run with the keys it got
wrong. A typo already costs the time it took, and the accuracy
beside the speed is where it is charged. **`scoreOf`'s explicit `accuracy` factor is the old
cube spelled differently rather than a change of position** — `words` and `wpm` are both net of
typos now, so accuracy reaches the product three times over and the score is the number it
always was, to the character. `constants/metrics.test.ts` pins that ratio at 0.729 for exactly
that reason: the two spellings are not obviously the same one.

**And speed leaves out the first keystroke** — `wpmOf` divides `landed − 1`. The clock starts on
the first key, so n keys are n − 1 gaps, and counting the first credits a key typed in no time
(about 1% over a lesson). That is MacKenzie's convention in text-entry research, and `/help`
says it in plain words with the 19.8-rather-than-20 example. **The race is the one place it does
not apply**: its clock is the gun, so its first character took time like any other —
`constants/race.ts`'s `wpm` has no `− 1`. `/statistic`'s speed chart is `wpmOf` over a session's
hits and clock, and a row is one run, so that chart and these tiles are one figure.

**The progress reaches the page through hydration, not a fetch.** `hydrationPayload` carries
`learn` beside the settings, so the level and every letter's score are in hand before the render
starts — the row of letter caps above the lesson is part of the server markup. It sits between
the figures and the line rather than under the keyboard, where the progress it reports was two
screenfuls away from the lesson that had just moved it. A page render never asks for it and never
writes: the only write is a finished lesson.

## Practice mode

**The catalogue is content the app ships, and it belongs to nobody.** `texts` holds
`content` / `source` / `language` and **no owner**: there is no `user_id`, no saved caret
position and no `user_settings.text_selected_id`. Three check constraints on the table are
the contract — `source` in `quotes | motivational | facts`, `language` in
one of `LANGUAGE_NAMES`, and `char_length(content) between 100 and 200`. The bounds are what make
"save on completion" a sane rule, and `constants/texts.ts` names the same two numbers for the
client.

**The catalogue never reaches the browser.** It is not browsable, not choosable and has no list
page, so shipping a few dozen rows to pick one from would be a list nobody is allowed to see.
`pickText` (`server/queries/texts.mts`) answers with one row: right language, not the one just
finished, and — via `NOT EXISTS` over `typing_sessions` — not one this account has already been
through. Nothing unread left means the round starts over rather than the mode running out.

**`app/routes/practice/next.ts` is a resource route** — a loader and no component, like
`app/routes/robots-txt.ts` — and the page fetches it with `useFetcher` for the first text as well
as every later one. Its header explains why that is a route of its own rather than the page's
loader, and what both query parameters (`exclude`, `language`) are for; `pickText`'s comment
explains why `exclude` is passed rather than left to the `NOT EXISTS`.

The area itself is shaped like the learn mode's (`routes/home`) — a plain block that grows to hold the
text. A passage is 200 characters at most, so there is nothing to scroll.

**The readout is the learn mode's stat block, not the live trio**, for the same reason it is
there: a passage is the unit of work, so it is the unit worth a figure, and the panel reports
the *last finished* one with the trend beside it. `routes/practice/Metrics`
selects, `components/Metrics` draws, and `metricsOf` (`constants/metrics.ts`) is the same
arithmetic Learn runs.

**Two tiles are Learn's and the third is not, and both halves of that are deliberate.** Speed
and accuracy carry over; the **score** does not, because a passage is anything from 100 to 200
characters and `scoreOf` multiplies by length — the number would climb with whatever the
catalogue handed over rather than with the typing. What takes its place is **Passages**, how
many have been finished this sitting, which is the one figure on the row that is about the
sitting rather than about a run, and so is also the one with no delta beside it. None of the
three is persisted, exactly as in Learn.

`npm run db-seed` fills the catalogue (`server/seed/catalogue.mts`), and **every row in it is
prose somebody might be glad to have read** — quotes, motivational lines written for this app,
and a page of things that are simply true and worth knowing: 180 rows, sixty in each of the three
languages. That is a rule about the race as much as about practice, since the two modes draw on
the same rows and a race is the one place a text is handed to somebody while other people watch
them type it. Don't add a source of random words: a drill of that shape is what the learn mode is for. Russian is written rather than
translated, and carries only letters, commas and full stops, which is every mark both russian
layouts have a key for.

The seed's header says why it is a script rather than a migration. **It makes the table say what
the file says**: a text already there keeps its row and its id, one the table lacks is added, one
the file no longer has is removed. So new texts and a new language both reach the live database by
a deploy, whose `migrate` service runs it every time. A text that is edited is removed and added,
and that has a small price: `text_id` is `on delete set null` in `typing_sessions` and
`race_results`, so a session typed on it keeps its keystrokes and forgets which text they were.

