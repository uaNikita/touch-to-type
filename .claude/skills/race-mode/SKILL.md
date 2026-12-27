---
name: race-mode
description: How the multiplayer Race mode works — the Socket.IO namespace and its four events, the Race status machine and its five endings, the lobby's two clocks, the in-memory store, a racer's identity and the forty animals, the lanes and the result screen, and the two ways a finished race is written down. Use whenever you touch anything under app/routes/race/, server/controllers/modes/race/, constants/race.ts, public/animals/, components/Animal, queries/race.mts, race_results, or /race/laps — and before answering any question about racing, lobbies, racers, lanes, laps or race results.
---

# Race mode

The architecture and conventions this mode is built on are `CLAUDE.md`'s; what follows is only
what is true of racing. When a rule here and that file disagree, say so rather than guessing —
one of the two is stale.

**One thing about this mode is unfinished, and it is one thing rather than a list: races live in
memory**, so a restart takes any race in progress with it
and the mode cannot span two processes. `store.mts` is the seam that closes it.

**Race is a layout over one page and one url.** `routes/race/layout.tsx` opens the `/races`
connection, puts it in the store, asks whether the visitor is already racing and holds `Pending`
— the mode's name over a loader, which the page draws for its own waits too, and all the server
can render of the mode — until that resolves — `undefined` is "not asked yet" and `null` is "no race", and the page below
needs to tell them apart because one of them means ask for one.

**The connection lives exactly as long as that layout, and closing it is load-bearing.** It used
to be kept in the store and reused across mounts, which meant a visitor who walked off to
`/practice` mid-lobby was still a racer as far as the server knew: the room started without them
and the whole field waited out `FINISH_GRACE` for somebody who had left. `disconnect` on unmount
is what makes `dropRacer` fire, and `clearState` beside it is what puts `active` back to
`undefined` so the next mount asks again.

**`/race` is then the whole mode**: asking, waiting, racing and reading the result are states of
one page rather than pages of their own. **Opening the url is the ask**, so there is no **Start**
button and no paragraph explaining the mode to somebody who has already chosen it — /help says
it at length.

The one answer that is not a race — no texts in a language, a race the visitor is somehow
already in, a database that is not answering — draws `Refused`: the mode's name, the reason in the
visitor's language and a **Try again** button. The layout draws the same screen when the connection
itself is refused. **Every failure on the way to a race has to be answered**: a handler that threw
into the log left the page on its loader for good. That button is
the only button in the section before the flag: with the asking done on arrival, a refused
visitor would otherwise be left on a page that has stopped and offers nothing. The ask is guarded
by a ref rather than by an empty dependency array, because `useQuickStart`'s `start` is a new
function every render. **It is not made at all on a screen with nothing to type on**
(`isKeyboardless()`): a phone is shown a notice in place of the page, but the page is still
rendered and its effect still runs, and a racer who can never type would hold a lane in somebody
else's race until the clock ran out.

**A refusal crosses the wire as a name, never as a sentence** — `RACE_REFUSALS` in
`constants/race.ts`, for `quick start`, `get race` and `type` alike — and the page words it
under `race.refusals` through `routes/race/refusal.ts`. The server knows no visitor's language,
and the browser does. A name the page does not know gets a generic line rather than being shown
as it came.

Socket.IO on namespace `/races`. The handshake asks `getSessionUser` for a better-auth session
and falls back to the `tt_anonymous_id` cookie for someone watching without an account
(`server/controllers/modes/race/socket.mts`). **`quick start` asks again for a signed-in visitor**,
since a connection outlives a session: one signed out from another tab or device used to race on,
and file its results under the account, for as long as the page stood open. The refusal is
`signedOut`, and `useQuickStart` answers it by asking for the account — the 401 clears it off the
page — and connecting afresh, as an anonymous visitor.

**Races live in `store.mts`, and that module is the seam rather than the storage.** Behind it is
still a module-level array, so races don't survive a restart and won't work across processes — but
nothing outside that file knows it, which is what makes redis a change to one module instead of
to `Race`. The two lookups carry the rules the array cannot, and both were bugs before they were
functions: **`findByParticipant` ignores a finished race** (otherwise the first race a visitor
ran would lock them out of every other one for as long as the process lived), and `findOpen` only offers a race still in its
lobby.

**A race takes its text from the `texts` catalogue**, through `pickText` with no `userId` — the
same rows `/practice` draws on, and **it may not have a corpus of its own**: the catalogue's
check constraint keeps a text between 100 and 200 characters, which is what makes a race and a
practice run comparable pieces of work. `RaceOptions.textId` carries the row so a finished race
can be saved as a session.

**Which language it picks in is `RACE_LANGUAGE` (`constants/race.ts`), and it is the mode's
answer rather than the visitor's.** It followed whichever keyboard they had chosen, which reads
as respect and is the opposite at this much traffic: `findOpen` matches on language, so two
visitors on different layouts could never be put in one room and each of them raced alone while
the other was on the site. One language is what makes a race a race. `quick start` therefore
takes **no argument at all**: nothing about a race comes off the wire that the server can decide
itself.

The plumbing around it stays general on purpose: a race still carries a language and `findOpen`
still matches on one, so the day there are two rooms' worth of people this is one line to
delete. What the visitor is told is `LanguageNote` in the route module, which is drawn only when
their own keyboard is set to something else — switching that setting is not enough on its own,
since their system layout is what decides which characters arrive, and no setting here reaches
it.

**What is in those rows is a race decision as much
as a practice one** — every one of them is prose worth reading, and a word drill has no place in
it; see [Learn and Practice](../../../CLAUDE.md#learn-and-practice).

Client→server events are **four, bound in two places**, which a reconnect has to respect:
`get active race`, `get race` and `quick start` are bound once at connect in `socket.mts`;
`type` — the one a race actually runs on — is bound per racer in `Racer.setSocket`, so a visitor
who has not joined cannot emit it. All four are callback-style, **and none may call what the
client sent without `ackOf` (`ack.mts`) around it**: a message with no callback used to throw on
the socket's own stack and take the whole process down. **`type`'s ack answers on
every path, success included** — the client only marks a chunk sent when one arrives, so a
silent success would leave it unable to tell a chunk that landed from one still in flight, and
unable to offer a refused one again. Advancing optimistically before the emit would mean a
`Wrong string` is never re-sent: the racer types to the end while the server still holds them
mid-text, and nothing finishes them but the 30 s deadline. One chunk is on the wire at a
time for the same reason — the server matches a chunk against the text it has *left*, so a
repeat would be refused. **There is no fifth event and no button before the start line**:
joining is the whole of asking for a race, and `addRacer` opens the lobby itself.
Server→client: `registered`, `move` (status + optional counter/users), `error`.

**`type` carries a typo count beside the characters, and it is the one number on the wire that is
reported rather than observed.** A typo never leaves the browser as text — the client sends only
what was right — so the count is the only way the *rest of the field* can be shown a racer's
errors at all — from that racer's finish, in their lane's caption. It sits between the string and the ack because
socket.io wants the ack last. What it is **not** is a record — nothing is decided by it, and a
session is still written by the client that counted the keystrokes.

**Which means the client's `sendTyped` has to test the count as well as the characters.** It is
a `_.throttle`, and it bailed out on an empty chunk — so a burst of typos, which moves no characters, went nowhere and
the errors everybody else's screen shows sat still until the racer got the key right. The
guard is now "no characters *and* no typo since the last ack", and both `sentText` and
`sentTypos` move only on the ack. Nothing goes up once the race is over: the flag unmounts the
surface, which zeroes the page's count, and that read as a count that had changed.
`typosBefore` is the same problem on the way in — what the server's count is ahead of a page that
has just reloaded. Both halves of that are load-bearing: an empty chunk is
something `Racer.type` accepts, so testing the characters alone would let the follow-up call
the ack makes keep the wire busy with empty chunks for the whole race.

`Race` (`Race.mts`) is a status machine: `created` → `waiting for racers` (the lobby's two
clocks) → `final countdown` (3 · 2 · 1 · Go) → `start` → `ongoing` (polls progress every 500 ms)
→ `endend`. Idle races self-destruct after 1 hour.

**`end` also takes every racer's listeners off their sockets** (`Racer.detach`). The socket
outlives the race and carries the rematch, and the finished race's racer used to answer first:
`notRunning`, to characters meant for the next one.

**There are five ways a race can end.**
The last racer finishing is the obvious one. Then: a 30 s deadline armed by the *first* finisher
(`racerFinished`), because otherwise a racer who walks away at forty percent leaves the whole
field watching a track that never ends; every remaining racer having been away for
`RETURN_SECONDS` (10), which the poll notices; the
last racer leaving a lobby; and the idle hour. **Every timer a race owns is a field so that
`end` can stop it** — otherwise a countdown still in flight walks the machine on past the
finish, into `ongoing`, after the race has been called. `server/controllers/modes/race/Race.test.mts`
pins all of that, and it is the reason that file exists.

**A racer who went away is waited for `RETURN_SECONDS` (10), and then counts as done.** A reload is
a socket closing and another opening, and a second without a network looks the same from the
server, so a race run alone used to be over the moment its only racer refreshed, and what they came back to was a result: first of one, at one per cent.
`Racer.droppedAt` is when they went, `setSocket` clears it, and `allDone` reads it — the poll is what
ends a race nobody came back to, so there is no timer for it. A finisher watching somebody else
leave waits the same ten seconds. Before the gun nothing is waited for: `dropRacer` takes the lane
away at once.

**A race that stopped without them is what they come back to, and it says why.** For
`RESULTS_GRACE` it is found like any other result, and the page puts `race.stopped` over it — read
off their own lane, which is `dropped` with no `time`. A result of one per cent with no word of why
reads as a race that broke. Don't put them in a new race instead: what they came back for is the
one they left, and **Race again** is one press away.

**A lost connection comes back through the same door as a reload.** The server says `registered` on
every connect, and `Track.sync` asks `get race` where it stands: a chunk on the wire when the
connection went is never answered, so `awaitingAck` would otherwise hold the typing back for good.
What was typed offline is kept, typos included, and the rest of it is sent. A finished race does
not ask, and `resumeRace` ignores an answer of "no race" while there is one on screen — a result
being read must not turn into a new race because the wifi blinked. A race that really is gone, by
a restart or by a lobby that closed without this visitor, is refused to `sync`, and the page then
asks for another.

`end()` then hands the race to `onEnd` after a minute, which is how the store forgets it. The
minute is deliberate: the results are worth answering by id after the flag, so a reload of that
page finds the race rather than an error — and nothing is waiting on it, since
`findByParticipant` treats a finished race as over immediately.

**The lobby runs on two clocks, and the start rule is whichever fires first.** **Don't fill the
empty lanes with pacemakers** — that was tried, and a clock the visitor can watch beats a field
they will later work out was machinery.

| | value | what it is for | moved by an arrival? |
|---|---|---|---|
| `OPEN` | 15 s from when the room opened | the longest anybody waits, and the "nobody came, run it alone" trigger | **never** |
| `GRACE` | 5 s, armed by the second racer | there is a race to be had, so what is left to wait for is stragglers | yes, wound back by each |
| `CAPACITY` | 5 | the room is full and there is nothing left to wait for | — |

`lobbyTick` is the only thing that reads them: it re-derives the answer from the deadlines every
second rather than trusting a timer, so an arrival or a departure moves the start by changing a
deadline and calling it again. Three things follow:

- **`OPEN` never moving is what makes a trickle of arrivals structurally unable to hold the
  start line.** The long clock *is* the cap; don't bolt a `LOBBY_MAX` on beside it.
- **A departure can only bring the start forward.** `dropRacer` takes `graceAt` away when the
  room drops back to one — the thing it was waiting for was stragglers to a race, and there is
  no race to straggle to.
- **The counter counts to the gun, not to the end of the lobby.** `TO_THE_GUN` is what
  `lobbyTick` adds, so the number runs straight into `finalCountdown`'s three-two-one instead of
  resetting from 1 back to 3, which reads as the start slipping away. The only thing that
  changes when a second racer arrives is the wording — *Waiting for racers* becomes *Starts in* —
  and the number dropping with it is the good news.

**`isOpen` and `isJoinable` are two questions that were one predicate, and that was a bug.**
`isOpen` asks whether a racer has raced yet, which is still true a second before the gun — that
is what decides whether `dropRacer` takes their lane away or leaves it on the track. `isJoinable`
asks whether a newcomer may be put in, and it stops at `final countdown` and at `CAPACITY`:
handing somebody a text a second before the gun is the worst thing the mode can do to them.
`findOpen` reads the second one.

**`CAPACITY` is 5, and the reason is not that a bigger race is more fun.** The failure mode at
low traffic is two visitors who were both here and got put in separate rooms, which is exactly
what a fourth arrival at a cap of three does. `LANES` (2) is a different number doing a different
job: how many lanes a *waiting* room draws. One empty lane beside you reads as room for somebody
and two read as nobody came, so the table starts at two and grows — which means a seat is only
waiting in advance for the second racer, and a third makes the table jump. That is the right way
round; the jump is rare and it is good news.

**A race of one is a lap against the clock, and it is drawn as one.** The lanes give a solo
finisher their speed and their errors, and `Lanes` withholds the cup — a gold trophy for beating
nobody is the kind of flattery that makes a visitor trust the rest of the screen less.
`fieldSize` in `race_results` is 1, which the `place between 1 and fieldSize` check is happy with.

**What a solo race is actually buying is worth being clear about, because it is not company.**
Two visitors can never both be sitting in separate empty rooms — `findOpen` puts the second into
the first's. What they can do is miss each other in *time*: the joinable window is `OPEN` out of
a whole cycle of lobby plus a minute or two of typing, so two people who are both around meet
maybe one attempt in eight. A solo race does not fix that; what it fixes is that the first
visitor is still on the site at all when the second arrives, typing for a minute rather than
leaving after thirty seconds of an empty screen. Presence is bought at the cost of availability,
and **Race again** is the only thing that converts one back into the other — which is a reason
not to bury it.

**A racer's identity comes from `constants/race.ts`** — 40 animals, and a name that carries the
animal ("Swift Otter"), **drawn at random from whatever the race has not handed out yet, and
lasting exactly one race**. The draw is from what is free rather than from the whole list,
because two racers sharing an animal would be two identical drawings in two lanes; past forty
racers there is nothing left and the whole list is offered again. **Don't seed it from the account
id or the anonymous cookie token** so that being the Otter every week means something: an
identity that follows the visitor lets a cleared cookie change who they appear to be, and puts
two strangers in the same seat of two rooms in the same costume.

**The name goes over the wire as two ids, and each reader puts it together.** `RacerView`
carries `adjective` and `animal` rather than a name, and `useRacerName` (`routes/race/`) spells
them out of `race.adjectives` and `race.animals` in `constants/i18n` — one race is "Kindly
Heron" to an english reader and «Добрая цапля» to a russian one. Russian is why it cannot be a
string from the server: the adjective takes the animal's gender, so its forms are context keys
(`swift_female`, `swift_neuter`, beside a masculine base) and `ANIMAL_GENDER` in
`constants/i18n/gender.ts` says which one an animal reads. A new animal is a drawing, an
english word, a russian word and a gender — `constants/race.test.ts` holds the first two to
the list, and the type of the gender table holds the last.

**`RacerView.id` is opaque and race-scoped**, and it has to be — it goes out to every other racer
in the room, so the account id or the anonymous cookie token may not be in it. `RacerData.you` is
how a client knows which lane is its own.

**The drawings are `public/animals/`, five svgs to an animal, and `components/Animal` puts one
into the page.** `otter.svg` is the still one, for a list and for the moment before the rest has
arrived; `otter-ready`, `-run`, `-joy` and `-tired` move. That is a wrapper component where the
[icons rule](../../../CLAUDE.md#icons) says there should not be one, and the reason is that lucide's
rule does not reach: an icon is `import { Flag }`, chosen where it is drawn, and an animal is chosen
by the *server* — the name arrives over a socket, and no import takes a string.

- **Fetched, and only for who is racing.** The folder is ~8 MB, and one animal's five files are
  ~60 kB compressed. `Animal` asks for all four states as soon as a racer is in the lobby, so by the
  gun no change of state waits for the network. `drawings.ts` keeps what came, for as long as the
  page lives.
- **Inline, never an `<img>`.** The colour is the css `color` around the svg and the tempo is
  `--pace`, and neither reaches a separate document. The shading is black and white at a low
  opacity, so it works over any lane in either theme. `--tex` turns it down, 1 to 0; nothing
  sets it.
- **Leave the files as they come.** The frames stand in a row inside the svg and a rule of its own
  steps through them, so svgo breaks one and `overflow: visible` shows the whole row. The rule is
  named after the number of frames (`rc8`), so several svgs on one page declare the same thing
  twice rather than fight over it.

`constants/race.test.ts` holds the folder to `ANIMALS` — a missing file is an empty lane, or an
animal that stops moving halfway through a race, and no build or typecheck can see either.

**Every drawing shares one ground, and the lanes stylesheet depends on it.** In the 24-unit frame a
land animal's feet sit at 22, and a bird flies higher up. `.runner` hangs the frame
`var(--mark) / 12` below the road so that the feet land on it, which nothing checks — a new drawing
has to keep that line, or its animal runs under the road or floats above it.

**A drawing is 120px in a field of one or two, 84px in one of three and 56px past that.** Five lanes
at 84px already put the line being typed under the bottom edge of a laptop's screen.

**What the animal is doing is `Lanes/Runner`, and it is decided in the browser.** `ready` before
the gun, `run` after it, `joy` for the first over the line, `tired` for everybody else who is done —
and for a racer whose speed has dropped well below their own average and stayed there.

- **`gait.ts` is that last rule, pure, on two thresholds**: under 60% of the average for a second
  and a half to tire, over 85% for one second to recover. One line would flip the drawing back and
  forth. The speed is read over the last two seconds, so a lane that stops tires in two and a half
  — any sooner and ordinary pauses between words do it — and the visitor sees it about a second
  later than that, since the lane itself lags the keys. Before the first character it waits three,
  and it never tires on a tick where the speed is coming back. It runs on a clock of its own rather than on `move`, because the server sends nothing while
  the whole field stands still, which is exactly when an animal has to notice that it stopped.
- **`--pace` is written straight to the element, and the animation's time is stretched with it.** An
  animation keeps its time and not its frame when its duration changes, so the pace alone would
  throw the drawing to another frame of its stride twice a second.
- **A tired animal that stands is held on its first frame**, or it would walk on the spot. The ones
  that fly or swim are listed in `AFLOAT` and never held: they stay up by moving.

**A racer's time is the race's clock, not their own.** `Race.startedAt` is stamped when the gun
goes off and `RacerView.time` is milliseconds from it — one anchor for the whole field, which is
the whole of what makes two times in one race comparable — a start stamped per racer at the
**lobby** makes whoever waited longest for the countdown appear to have taken that long over the
text. `time` being absent is also how a finisher is told from a racer still going.

**The lanes are the screen, and waiting, racing and finishing are what happens in them.**
`app/routes/race/Lanes/` is all three states. Each lane is a road across the whole column with the
animal on it and a caption under it — place · name · speed · errors — and nothing about it moves
at the gun or at the flag. It was a table with a header, a rule under every row and a hairline
road beside the name, which put two parallel lines in every row and five lines and six dashes in a
two-lane lobby; it read as a ladder. What it is now, and why:

- **No header and no rules; the road is the only line.** The unit sits beside its figure
  (`61 WPM`, `4 errors`), so a column needs no heading, and the figures keep a shared `min-width`
  so they still stand in columns. A caption sits *under* its road with the animal's height above
  it, which is what keeps it reading as that lane's rather than the one above. An empty cell is
  empty, never a dash.
- **The road spans the whole column**, about half as long again as a road squeezed between a
  name and three figures — the position of an animal is the thing a glance mid-race reads, and a
  longer common scale shows a smaller gap. It is a 4px band in `--tt-track` with the fill inside
  it rather than a hairline: with no other line in the field, it is the one thing a lane is drawn
  with. Still no dashed road and no chequered flags.
- **Mid-race a lane says as little as it can.** The visitor is reading the text and glances at
  the lanes to ask who is ahead, which the animals already answer. So a lane shows its speed,
  your own lane your errors as well (nothing else on the screen counts them), and a racer's place
  and errors turn up with that racer's own finish. The flag brings back whatever is still held.
- **Every lane has a colour, and it is the racer's rather than the row's.** `--tt-racer-1…4` are
  four hues at rule weight, spread around the wheel and away from gold's ~85, all at one
  lightness so no lane shouts over the caret — the same convention the finger `-line` set
  follows. The lane wears one custom property, `--lane`: the animal takes it whole and the road
  under it is `color-mix`ed into the band at 60%, because the drawing is what the eye is meant to find
  and a rule as loud as it would make every lane two things to look at. **Yours is gold whichever
  lane it is**, and that rule is written after the four so it wins on source order — the same
  "a state outranks a finger" shape the keypad uses. The index is a `data-lane` attribute and it
  is the racer's position in the server's order, not the row's: the rows re-sort at the flag, and
  a lane changing colour there would read as a different racer. **It is counted over the other
  racers alone** — counted with you in, five racers wrapped round four colours and two of the
  others came out the same.
- **The animal is placed *inside* the track** rather than centred on the progress point:
  its `translateX` is the progress times `100cqw - var(--mark)`, the road less the drawing, and
  `.track` is the container that `cqw` is measured from. Centred, the drawing hangs half over each
  end — so the nose would claim a progress the fill under it does not show. Don't go back to a
  `translateX` in per cent: that is of the element's own width, so the box has to be as wide as the
  road, and it scrolls the page sideways as it travels.
- **Empty seats are drawn while the race is open**, up to `LANES` (2) and no further. A second
  racer then fills a row that was already there instead of pushing the text and the keyboard
  down the page; past that the table grows, which is rare and is good news. **A seat nobody took
  stays until the flag, without its word**: taken away at the gun, it pulled the text up by a whole
  lane just as a solo racer started reading it.
- **The rows keep the server's order while the race is on and are sorted once at the flag.** A
  place is read out of `rank` either way, so the numbers are live; it is the *rows* that hold
  still, because a table re-sorting under you mid-word is one more thing to follow.
- **The cup goes up with a racer's own finish, not with the flag.** A place is final the moment
  they cross the line — anybody still typing can only finish later, and `rank` puts a later time
  behind an earlier one — so the news is worth having then rather than after the last lane comes
  in. The place slot in the caption is a cup and a digit wide from the start: cups arrive one
  racer at a time, and a slot widening under them would move names mid-word.

**Speed is a lane's own number, and the race's clock is what makes that possible.** `RacerData`
carries `elapsed` — how long ago the gun went off — and the client anchors its own clock to it.
An age rather than a timestamp on purpose: a browser whose clock is ten minutes out still reads
every lane right, and a racer who reloaded mid-race gets the anchor back. It is re-read on each
`move` rather than on a timer of its own, so a figure on a lane is exactly as old as the broadcast
that moved it.

**The count sits beside the mode's name, in every state**, and not across the middle of the
screen, where it stands in front of the lanes it is counting down to. `ModeHead` has an `aside`
for it — the one thing a mode may put on the right of its own name — and the **Race
again** button takes the same place after the flag, because it answers the same question: what
happens next.

**`constants/race.ts` owns the ranking and the two figures.** `rank` places finishers by the clock
and everyone else behind them by how far they got; `wpm` and `cpm` give a speed, whole, in the unit the
reader's locale reads (`SPEED_UNIT`). They are there rather than in the component because a saved result has to say the same thing the
visitor was shown. There is no clock among them: nothing in the mode prints a time, so nothing
formats one — add it with the column that needs it. A place is
spelled by the message file rather than here: `race.place` with `ordinal: true` is 1st, 2nd,
3rd in english by `Intl`'s ordinal rules and 1-е in russian.

**What is left over after the flag is one sentence, and one rule decides it** — **a race may not
be a place to lose**. The table already carries everybody's place, speed and errors, so
`Results/` is only what the table cannot say: the gap to the lane *directly ahead* (the smallest
one there is, and the one worth another go at) rather than to the winner, the accuracy, and the
offer of an account. Nobody is labelled last and there is no "you were beaten by" anywhere, and
no podium — that shows the field a second time, which the design's own note says too.

The wire types the result screen shares with the route module are in `types.ts` beside them, since
a component may not import a route module.

**The race mode never called `addTouch`, and that was a real bug rather than a design.** Learn and
Practice both tally through it; race's own `onType` did not, so `main.sessionStatistic` stayed
empty for a whole race — the accuracy at the flag was *always* missing, and the session a race
filed recorded no keystrokes at all. The handler tallies now, `(rest[0], char)`, which is also
what feeds the typo count going up the wire.

**Accuracy is read off the lane, and the two figures it needs are already there.** A lane carries
how much of the text a racer got through and the typo count they reported, and the server saw a
typo no other way — so those two *are* the accounting rather than a second one, and
`accuracyOf` (`constants/metrics.ts`, the same one `metricsOf` uses) turns them into the figure.
`Results` takes `textLength` and works it out itself.

It was snapshotted out of `main.sessionStatistic` at the flag, and had to be: putting the result
screen up unmounts `TypingText`, and `useTypingLoop` zeroes the session statistic when the surface
unmounts, so reading it there would have read zero. That number was right and could only be read
once — a reload found the race again and still had no keystrokes left to count. Reading it off the
race is what makes the whole result survive a reload rather than most of it, and it took a
`hits` prop, an `accuracy` state and the snapshot in `end()` out with it. `typos` stays a prop:
that one goes up the wire.

**A finished race is written down twice, by different halves of the app, and neither write can
produce the other.** The *session* — what one person typed — goes from the client through
`processAddStatistic({ mode: 'race', textId })`, because only the client saw a typo. The *result* —
where they came in a field — comes from `Race.end()`, because only the server saw the whole field,
and there is nowhere in a session row to put a place and a field size. `race_results` is that
table: one row per racer per race, carrying the place, the field size, the time, the progress and
the animal they raced as. The animal is stored rather than derived, because `racerIdentity` walks
past one already on the track and so cannot be asked again afterwards. Anonymous racers get no row,
on the same terms typing sessions leave them out.

`Race` does not write it: `results()` computes the rows and `RaceOptions.onResults` hands them
over, wired in `socket.mts` to `saveRaceResults`. **That is a callback rather than a query import
for the reason `onEnd` is one, plus a measured one** — importing `queries/race.mts` into `Race.mts`
put a connection pool in the module graph of `Race.test.mts`, and the suite went from 3.5 s to
75 s. A `import type` from that module is fine; a value import is not.

**`/race/laps` is the history, and it is off the menu for now** — reachable by url and by nothing
else, which is what took race's submenu with it. It was placeholder markup listing rooms to join,
from when a race was something picked off a list. Its loader reads `getLaps` and it is behind an
account like `/statistic` — same shape, a `null` loader answer and a sign-in page in place of the
rows, at 200 rather than as a redirect. It stays because it is the only reader of `race_results`:
without it that table, `saveRaceResults`, `getLaps` and `onResults` are all a write into nowhere.

**It sits outside `routes/race/layout.tsx`, url notwithstanding, and that is the point of the
layout being the socket rather than the section.** Under it, a page of rows out of postgres
opened a `/races` connection, asked whether the visitor was in a race and drew a loader until
the handshake answered — so the page was a spinner in the server markup and joined the racing
namespace to read its own history. `app/routes.ts` is a flat table of urls, so taking it out of
the layout costs nothing but its own `meta`, which it now has.
Two things are worth fixing before it earns a link back — a lap's **time** is only comparable
within one text, where a **speed** (which `wpm` will work out from the time and the text's length)
is comparable across all of them; and a first place out of a field of one is not a ranking, so a
lap should say how many lanes it was won from the way the result screen does.

`end()` also calls `setRace(null)`, because a finished race is not one to be sent back into —
while the store still said it was, `routes/race/layout.tsx` redirected the visitor back to it
from anywhere under `/race`, which is what a rematch would have run into. All three ways into a
race go through `app/routes/race/useQuickStart.ts` — the mode's page asking on arrival, its
**Try again** after a refusal, and **Race again** after the flag. A rematch is not a different
request, and a second copy of the refusal handling is how the two would come to disagree about
what a refusal looks like.

Unfinished here: `'endend'` is the literal status string used throughout (a typo, but
load-bearing — don't rename it in isolation); and **races live in memory**, so a restart takes any
race in progress with it and the mode cannot span two processes — which is the one thing left, and
the one `store.mts` exists to make a change to a single module. The mode's
debug `console.log`s are gone; output goes through `server/utils/log.mts` now, and the only two
`console` calls left in `server/**` are the pool's error handler (with its `eslint-disable`) and
the seed script, which is a CLI.

The sockets are the one part of `server/**` that stays on **node's** side of the vite split, and
`index.mts` imports them rather than `app.mts`: they attach to the http server, which exists once
and only in the bootstrap. That is also why `server/database.mts` caches its pool on `globalThis`
— the sockets reach `auth.mts` and through it the pool, from the other graph.

**A race has no url of its own, and the mode is the single `/race`.** The id was a segment for a
while — `/race/race-<id>` in v5, then an ordinary `:raceId` — and it bought nothing the store
does not have: `race.active` is what the page renders, and a reload finds the visitor's race by
asking `get active race` rather than by reading the address bar. What the segment *did* buy was a
hole. `get race` called `addRacer` on anybody it did not recognise, a branch the legitimate path
never reaches — `quick start` has already added them by the time the id comes back — so its only
live effect was that a shared link put a stranger into a race at any status, three quarters run
or already over. `get race` now reads a race the caller is in and refuses otherwise; putting
somebody in one is `quick start`'s job alone.

So there is no `<Navigate>` in the layout, no length check or `ErrorBoundary` on a loader (an
unknown `/race/…` is the catch-all's), and no `navigate` in `useQuickStart` — putting the id in
the store *is* the navigation.

**`end()` does not clear the race**: clearing it would send the page off to ask for another race over the top of the result the visitor is
reading. The finished race stays the active one until **Race again** replaces it, and the next
mount of the layout finds none — `findByParticipant` ignores a finished race.

**A reload finds the result again, and `findFinishedByParticipant` is the whole of how.** The id
is in the store and a reload does not keep it, so the browser has to be told it a second time —
and `get active race` is where, because a race that has reached the flag is still the race the
mode is showing until **Race again** replaces it. It is a second lookup rather than a loosening of
the first: `findByParticipant` guards every way *into* a race and has to keep ignoring a finished
one, or a rematch would be refused for a minute. Nothing else changed — `get race` already
answered for a finished race, because it finds a racer by participant rather than by socket, and
`RESULTS_GRACE` already kept the race findable by id for exactly this. A finished race is
deliberately not put back under the new socket: `setSocket` binds `type` and a `disconnect` that
drops a racer, and `dropRacer` returns outright on a finished race — marking the lane *left* would be
what a visitor who walked out of a result and came back then read on their own row.

The window is `RESULTS_GRACE` and it answers **every** arrival at the mode, not only a reload: for
a minute after the flag, somebody coming back from another page reads their last result instead of
being put into a new race. That is the cost, and it is why the number is a minute — the result
screen leads with **Race again**, so the way on is one press, but a longer window would start
reading as the mode having stopped. What is genuinely lost past it is the whole result, which is
honest: the race is gone from memory by then.

