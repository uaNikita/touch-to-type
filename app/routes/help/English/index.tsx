import { useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { guideHref } from 'constants/guide';
import Email from 'components/Email';
import Keypad from 'components/Keypad';

import Bands from '../Bands';
import ModeMap from '../ModeMap';

import type { Section } from 'components/Contents';

import styles from '../help.module.scss';

// the rail's map of this page, at module level so its identity is stable — `components/Contents`
// measures against it on every scroll and re-reads the page when it changes. every id below is
// a heading or a mode block in the markup, and the two are only kept in step by hand
export const sections: Section[] = [
  { id: 'top', label: 'How this works' },
  { id: 'basics', label: 'The basics' },
  { id: 'modes', label: 'The three modes' },
  { id: 'learn', label: 'Learn', nested: true },
  { id: 'practice', label: 'Practice', nested: true },
  { id: 'race', label: 'Race', nested: true },
  { id: 'numbers', label: 'The numbers' },
  { id: 'settings', label: 'Settings' },
  { id: 'stats', label: 'Your stats' },
  { id: 'account', label: 'Your account' },
  { id: 'contact', label: 'Bugs and ideas' },
];

// the long version of everything the modes only hint at, and the one screen in the app that is
// read rather than typed at — so it is written the way you would explain it to somebody sitting
// beside you, and every number in it is the number the code actually uses.
//
// the ids below are link targets rather than decoration: `#modes` is what every ModeHead has
// always pointed at, and `#learn` / `#practice` / `#race` are what it points at now, one per
// mode. ModeHead builds them out of the mode's id, so an id changed on one side only lands the
// visitor at the top of this page instead — keep the two in step
const English = () => {
  const { t } = useTranslation();

  return (
    <section className={`prose ${styles.help}`}>
      <h1 id="top">How this works</h1>

      <p className="prose-lead">
        Hi. <em>Touch to Type</em> is a place to teach your fingers the keyboard, so that your
        head can get on with what you were actually trying to write. You don’t need an account
        and you don’t need to set anything up — press a key and you have started.
      </p>

      <p>
        This page is about the app. How to practise is a page of its own:{' '}
        <Link to="/guide">How to learn to type</Link>.
      </p>

      <h2 id="basics">Five things that are true everywhere</h2>

      <p>Wherever you type in the app, the same small contract holds.</p>

      <ul>
        <li>
          <strong>The line has to be listening.</strong> Open a mode and it already is. Click
          somewhere else and a veil appears saying <em>Click or press Enter to activate…</em> —
          do either and you are back in.
        </li>
        <li>
          <strong>There is no Backspace.</strong> A wrong key is counted and the caret stays
          exactly where it was, red, until you land the letter. Shift, Escape and the arrows
          are quietly ignored too, and a key held down counts once, so nothing you press by
          accident becomes a mistake. Tab is the one exception: it steps out of the line, the
          way it does on any page, and Enter brings you back.
        </li>
        <li>
          <strong>Shift belongs to the other hand.</strong> A capital, or a mark that sits above
          another on its key, like ? or !, takes the Shift on the far side from that key: the
          right Shift for A, the left one for P. Press the wrong one and the line simply waits,
          without counting a mistake, and a note above it says which Shift it wants. The same note
          tells you when Caps Lock is on — the line takes nothing until it is off, because every
          letter would come out in the wrong case.
        </li>
        <li>
          <strong>The keyboard on screen is a step ahead of your hands.</strong> It lights the key
          you need next in blue, colours the finger that owns it, and flashes red when you miss.
          Try not to look at your real keyboard. That is the whole trick, and it is the only part
          that is genuinely hard. <Link to={guideHref('looking')}>When a glance down is fine</Link>.
        </li>
        <li>
          <strong>Nothing to save and nothing to submit.</strong> Settings apply the moment you
          press them, and a run is recorded when you finish it.
        </li>
      </ul>

      <figure className={styles.figure}>
        <Keypad settings={false} />

        <figcaption>
          That is your own board rather than a picture of one — the layout you are on, drawn the
          way you have it set. No key is lit on it because nothing is being typed here: the blue
          one turns up the moment a lesson does.
        </figcaption>
      </figure>

      <h2 id="modes">The three modes</h2>

      <ModeMap />

      <p>
        They share the keyboard, the settings and the statistics underneath, so nothing you learn
        in one is wasted in another.
      </p>

      <section id="learn" className={styles.mode}>
        <h3>
          Learn <span className={styles.tag}>{t('help.modes.learn')}</span>
        </h3>

        <p>
          This is the front door — the home page — and it is where most of the actual learning
          happens. Level one hands you five letters, <b>e t a o i</b>, and every level after that
          adds exactly one more, in the order English really uses them. Twenty-two levels take you
          through the whole alphabet, and six more follow it, one each: capitals, then the full
          stop, the comma, the apostrophe, the hyphen and the question mark. Lowercase letters
          alone can’t type a sentence, and everything you will type outside this page is
          sentences. Twenty-eight levels in all.
        </p>

        <p>
          <strong>On a Russian layout it is a Russian course</strong>, with levels of its own.
          Level one is <b>о е а и н</b>, the alphabet takes twenty-nine levels and ends on{' '}
          <b>ё</b> — the rarest letter in print, since most printed Russian writes <b>е</b> in
          its place — and five more follow: capitals, the comma, the full stop, the hyphen and
          the question mark. The comma comes first because Russian sets about two for every full
          stop, and there is no apostrophe because Russian has no use for one. Thirty-four levels
          in all.
        </p>

        <p>
          <strong>On a German layout it is a German course.</strong> Level one is{' '}
          <b>e n r i s</b>, and the alphabet takes twenty-six levels, the umlauts and <b>ß</b>{' '}
          among them, ending on <b>q</b>. The same five marks follow, in the same order as in
          Russian: German sets more commas than full stops too, and hardly ever an apostrophe.
          Capitals matter more here than anywhere else, because every German noun takes one — so
          the nouns wait for the capitals’ level rather than being typed wrong in lowercase until
          then, and the lessons before it are verbs, adjectives and the small words. Thirty-one
          levels in all. Each course keeps its own progress, so switching layouts picks each one
          up where you left it.
        </p>

        <p>
          Most lessons are made of real words, spelled only out of letters you have already met —
          and each of those still under 85 gets as much of a lesson as all the ones you have
          learnt put together. One such letter is in half the words, two are in about a third
          each, however rare they are, so <b>q</b> gets as much of your time as <b>n</b> does.
          What holds a letter back makes no difference: one you keep missing and one you type
          cleanly but haven’t typed often enough yet share the lesson evenly. You don’t have to
          notice this. It just quietly follows you around.
        </p>

        <p>
          <strong>About one lesson in three is combinations instead.</strong>
          {' '}
          These are the joins the language leans on most — <b>er</b>, <b>th</b>, <b>ing</b> in
          English, <b>ст</b>, <b>но</b>, <b>про</b> in Russian, <b>ch</b>, <b>ei</b>, <b>sch</b>{' '}
          in German — and the ones where a single
          finger has to move twice, like <b>ed</b> or <b>un</b>, each typed four times running and
          then again later on. Nothing in them is a word, and that is on purpose: fast typing is
          made of joins like these, and words only meet them in passing. Which kind comes next is
          left to chance, except right after a letter opens — then the next lesson is always its
          combinations, before it goes into words. A note at the bottom says so as one starts,
          except right after a letter opens, when the letter’s own card is in front of you. Any
          other combinations lesson shares out its joins the way a lesson of words does its
          words. When all you have left under 85 is a mark no join carries, like the comma, you get
          words in its place.
        </p>

        <p>
          A combinations lesson moves your letter scores like any other. It stays out of the
          speed arrow and your statistics, though: <b>ed ed ed</b> comes quicker than words do,
          and it would flatter you.
        </p>

        <p>
          <strong>Near the end, words give way to sentences.</strong>
          {' '}
          Once capitals and the full stop are open, two lessons in five are texts: a few short
          passages, each a small thought of its own, leaning on whatever is still under 85. Two
          more stay with words and one with combinations. A text asks for a new mark only as often
          as real writing does, so the words are still where you drill it.
        </p>

        <p>
          <strong>Lessons grow as you go.</strong> They start at two lines, take a line more for
          each third of the alphabet behind you, and are five lines once the marks open — about
          two minutes at the pace you will have by then. A real page asks you to keep going for
          longer than a minute, and that only comes from doing it.
        </p>

        <p>
          <strong>Every letter carries a score out of 100</strong>, and it is made of two things:
          how often you hit the letter, and how long your finger takes to get there from the
          letter before it. After each lesson both move towards how you have just typed it —
          roughly 40% what you did now, 60% what you did before, and less when the lesson only
          had a few of it. So a single bad lesson bends the number without deciding it, one slip
          on a rare letter barely moves it, and a good run counts for something.
        </p>

        <p>
          <strong>Half a second is the line for speed.</strong> Reach a letter in under 500
          milliseconds and its time costs nothing; slower, and the score comes down in
          proportion, so a letter that takes a whole second keeps half. That is not fast — it is
          about 24 words a minute. It is the pace of a finger that knows where it is going rather
          than eyes that went looking for the key, and that difference is the one accuracy alone
          could not see: you can type a whole lesson without a miss while looking for every key.
        </p>

        <p>
          Only the letters inside a word are timed. The first letter of a word also includes
          reading the word, and the letter after a miss times finding your way back, so neither
          says how well you know the key. A pause in the middle of a word counts as one second at
          most: stopping to think marks that letter down as slow, once, and doesn’t sink it.
          Combinations lessons aren’t timed at all.
        </p>

        <p>
          <strong>Capitals are one score, not twenty-six.</strong> A capital is its letter and
          Shift at once, so it counts for both, separately: the right key without Shift is the
          letter landed and Shift missed. Hold Shift with the pinky of the other hand —
          the one not typing the letter — and the line waits until both are right. Nothing typed
          with Shift is timed, a capital or a question mark: two hands at once take longer, and
          half a second is set for one finger.
        </p>

        <p>
          The full stop, the comma and the question mark go on the end of a word, so once they
          open, lessons start putting them there — and a word after a full stop or a question
          mark starts with a capital, the way a sentence does. The apostrophe and the hyphen live
          inside words, so they come with words of their own: <b>{'don\'t'}</b>,{' '}
          <b>{'I\'m'}</b>, <b>well-known</b>. While a mark is under 85 it gets its share of the
          words, exactly as a letter does.
        </p>

        <p>
          New letters need mileage: the score is held down until you have typed the letter a
          hundred times. Typed clean, that is about five lessons for each new one, and more with
          mistakes. It is meant to be — a letter you have typed a hundred times is one your
          fingers know, not one you got lucky with.
        </p>

        <p>
          <strong>
            The next letter opens once no more than one of your open letters is under 85.
          </strong>
          {' '}
          That is the entire condition. So most of the time you are learning two letters at once,
          and one stubborn letter doesn’t hold up the rest: your lessons keep working on it while
          new ones arrive. Clean typing does most of the work, and the time only
          asks that no letter still needs looking for: typed without a miss, a letter passes at
          up to about 590 milliseconds, and a little less for every miss. If one is held down
          by its time, hover it — its card says so. Passing 85 changes the keyboard too: from
          then on that key lights up only if you pause on it for a second, so you get the chance
          to find it without being shown.
        </p>

        <p>
          <strong>And a level is never taken back.</strong> Scores go down as well as up, which is
          the point of weighting recent lessons — but a letter slipping under 85 only means the
          next lessons will drill it, not that you lose what you earned. The one way back to level
          1 is yours to take: <em>Start over</em>, on the{' '}
          <Link to="/settings/courses">Courses</Link> tab of Settings. A really good lesson can
          even open more than one letter at once. Either way, a card shows you what opened: the
          letter, the finger that reaches it, and a few of the words it brings.
        </p>

        <p>
          The row of caps above the line is the whole course, marks and all: what is open, what is
          still locked and waiting, and how each one is going. A dot marks a letter still under 85:
          the next one opens when no more than one dot is left, and your lessons lean on the
          dotted ones.
          Hover any one of them for its exact score. Above the caps, at the end of every lesson, three numbers land — <b>speed</b>,{' '}
          <b>accuracy</b> and a <b>score</b>. <Link to="#numbers">What each of them means</Link>
          {' '}is written out below.
        </p>

        <p>
          <strong>The course ends with an exam.</strong> The last level only means everything is
          open. Once the last dot is gone, the next lesson is the exam: one text, five lines long,
          with every letter and mark of the course in it, and the keyboard on screen left blank —
          no letters on the keys and no key lit. Finish it at
          95% accuracy and half a second a key or quicker, and you have finished the course. Miss
          it and nothing is lost: whatever fell under 85 gets its lessons, and the exam comes
          round again, as many times as it takes. It can’t see where your eyes are, so the one
          thing left to you is not to look down.
        </p>

        <p className={styles.go}><Link to="/">Start a lesson</Link></p>
      </section>

      <section id="practice" className={styles.mode}>
        <h3>
          Practice <span className={styles.tag}>{t('help.modes.practice')}</span>
        </h3>

        <p>
          Learn drills the letters; Practice is where you put them back together into prose. The
          app hands you a passage — a quote, a line written for this app, or something that is
          simply true and worth knowing — and the moment you type the last character the next one
          is already on its way. There is no list to browse and no button to press in between:
          choosing what to type is one more decision between you and typing.
        </p>

        <p>
          Every passage is between 100 and 200 characters — about the size of a lesson — so a run is
          always something you can finish in one sitting, and one line in your statistics always
          means about the same amount of work.
        </p>

        <p>
          Signed in, the catalogue remembers where you have been: you won’t be handed a passage you
          have already typed until you have been through all of them, and then it starts the round
          over rather than telling you it has run out. Switch your layout to Russian or German and
          the texts follow: written in that language rather than translated, and using only
          letters, commas and full stops, which every layout here has a key for.
        </p>

        <p>
          Finish a passage and three numbers land above the line — your <b>speed</b>, your{' '}
          <b>accuracy</b>, and how many <b>passages</b> you have been through this sitting. There
          is no score here, and <Link to="#numbers">the section on the numbers</Link> says why.
        </p>

        <p className={styles.go}><Link to="/practice">Open Practice</Link></p>
      </section>

      <section id="race" className={styles.mode}>
        <h3>
          Race <span className={styles.tag}>{t('help.modes.race')}</span>
        </h3>

        <p>
          Open <Link to="/race">Race</Link> and you are already in one: a room that was waiting, or
          a new one opened for you. There is nothing to press — choosing the mode is the whole of
          asking. You race as an animal — Swift Otter, Bold Ibex, Quiet Hare — one of forty,
          drawn fresh for each race.
        </p>

        <p>
          Your animal runs along its own lane as you type, each one in its own colour — and yours
          is the gold one, so you never have to hunt for it. While the race is on, a lane says how
          fast that racer is going and little else: who is ahead is wherever the animals are, and
          your eyes belong on the text. Your own errors are there from the gun. A place, and
          everybody else’s errors, turn up the moment that racer crosses the line, and the flag
          brings back the rest. Up to five of you can be in one race, and there is an empty lane
          waiting from the start.
        </p>

        <p>
          The count is up beside the word <b>Race</b>: first what is being waited for and for how
          long, then <em>Starts in</em>, then the text is live — one of the same passages Practice
          hands out, so a race is a real piece of typing rather than a sprint. Races are in
          English for now, whatever your keyboard is set to — one language is what keeps
          everybody in the same room rather than in one each. Everyone’s progress
          updates twice a second, so you can watch the others creep up on you. Refresh in the
          middle and you are put back exactly where you were. With nobody else left in it, a race
          waits ten seconds for you to come back and then stops.
        </p>

        <p>
          <strong>If nobody else turns up, the race runs anyway.</strong> The room holds the door
          open for fifteen seconds — you can watch the count — and then goes with whoever is in it,
          which for now is usually just you. Somebody arriving cuts that short rather than
          extending it: the room has a race in it now, so it waits five seconds for stragglers and
          goes. Alone it is a lap against the clock: you get your speed and your errors,
          and no cup for beating nobody.
        </p>

        <p>
          A cup goes up the moment you cross the line — first, second or third, in a field that had
          somebody to beat. Your place is settled there and then: whoever is still typing can only
          finish behind you. Under the lanes, the one gap we show you is the gap to the lane next
          to yours — that is the one worth another go at, and knowing you were forty seconds off
          the front helps nobody. Nobody is called last. <b>Race again</b>, where the count was,
          puts you straight into the next room.
        </p>

        <p>
          Your result is kept for a minute after the flag, so a refresh brings it back rather than
          dropping you into a new race — and so does coming back to Race inside that minute. After
          that it is gone.
        </p>

        <p>
          Signed in, a race is kept twice over: as a typing session like any other, so it counts
          towards <Link to="/statistic">your stats</Link>, and as a result — where you came, out of
          how many. Nothing links to a list of them yet, so the flag is where you read one.
        </p>

        <p className={styles.aside}>
          <strong>Being straight with you: a race lives only as long as it runs.</strong> The room
          is held in memory, so a restart of the site takes any race in progress with it, and a
          race that goes that way is not written down anywhere. Races that reach the flag are
          kept. Nothing else here is waiting to be finished.
        </p>

        <p className={styles.go}><Link to="/race">Line up</Link></p>
      </section>

      <h2 id="numbers">Speed, accuracy, score and passages</h2>

      <p>
        Learn and Practice both put a small row of numbers above the line: how your last run
        went — a lesson in one, a passage in the other — with an arrow beside each figure for
        which way it has been heading. Until there is a run to read, the readings are dashes
        rather than zeros: nothing has happened yet, and a zero would be a claim about you. Rest
        the pointer on a figure and it shows you the sum it came from, with your own numbers in it.
      </p>

      <ul>
        <li>
          <strong>Speed</strong> is words per minute, a word being any five characters rather than
          a word you would recognise — the convention every typing test uses, so that a passage of
          long words and one of short words come out comparable. Spaces count towards it; a key you
          got wrong does not. It has already cost you the time it took to press, and the accuracy
          below is where a typo is charged. One key is left out on purpose: the clock starts on
          your first one, so that key took no time at all, and counting it would credit you with a
          key typed in zero seconds. A minute that held a hundred keys is 99 in the sum — 19.8
          rather than 20. It is how people who study typing measure speed, and it means a short
          run can’t flatter you. Most people who type every day sit around 40, and switching to
          touch typing usually costs speed before it gives it back — in the first weeks it is
          normal to come in well under what you managed before. If you are used to characters a
          minute, <Link to="/settings/appearance">Appearance</Link> switches every speed here to
          them: the same figure times five.
          <Bands low="40" high="80" />
        </li>
        <li>
          <strong>Accuracy</strong> is the share of your keystrokes that were right: the right
          ones divided by every key you pressed. Spaces count, and so does every wrong key — press
          two wrong ones before you find the right one and that is two. It is that run alone — not
          your history, and not an average of anything. Below 95% you
          miss more than one key every four words, and slowing down fixes that faster than
          anything else does.
          <Bands low="95" high="98" unit="%" />
        </li>
        <li>
          <strong>Score</strong> is the two put together, and it is weighted rather than fair: how
          many words you got down, times how fast you got them down, times your accuracy. Accuracy
          is inside all three of those, which is what makes it the whole opinion in the number —
          90% accurate is worth about three quarters of the points, 80% barely half. Typing fast
          and wrong is not an achievement here, and this is where the app says so out loud. A
          lesson counts as two lines at most, about twenty-five words, however long it has grown,
          so the score is roughly twenty-five times your speed, trimmed by accuracy — the scale
          below is the two above multiplied together. The arrow beside it is the part worth
          watching.
          <Bands low="950" high="1,960" />
        </li>
        <li>
          <strong>Passages</strong> is Practice only, and it is the odd one out: not a reading of
          the run you just did, but a count of how many you have finished since you opened the
          mode, with no arrow beside it — work done only goes one way. It sits where Learn puts
          the score, because a passage is anything from 100 to 200 characters and the score grows
          with length: it would go up when the catalogue handed you a long one rather than when
          you typed better. Counting them only claims to say how much you have done, not how well.
        </li>
      </ul>

      <p>
        <strong>The arrow is a trend, not one run against another.</strong> A single lesson set
        against the one before is mostly luck — speed wobbles by a word or two for no reason at
        all. So the arrow sets your latest runs against as many before them, every key and every
        second of each stretch taken together: three against three once you have six, growing to
        ten against ten. No arrow means the two came out even.
      </p>

      <p>
        <strong>The clock is that run’s own.</strong> It starts on your first keystroke of the
        lesson or the passage in front of you — not when the page opened, and not when you sat
        down — and stops on its last character. Thinking for a minute before you start costs you
        nothing.
      </p>

      <p>
        It stops when the line does. Click away, or switch to another window, and the veil goes
        up over the line — the clock waits behind it and picks up where it left off when you come
        back. Sitting in front of an open lesson and not typing is caught as well: a pause between
        two keys counts five seconds at most, so stopping to think mid-word costs you no more than
        that.
      </p>

      <p>
        Signed in, the row remembers: come back tomorrow and it opens on your last run, arrow and
        all, read from the runs your account has kept. Without an account it is about the sitting
        you are in — reload and it starts over, dashes again. The passage count starts over either
        way, since it is about this sitting. What is kept for the long view goes
        to <Link to="/statistic">your statistics</Link>.
      </p>

      <h2 id="settings">Make it yours</h2>

      <p>
        Two small slider icons sit at the edge of the column while you type, one beside the text
        and one beside the keyboard. Reaching for either doesn’t interrupt anything — the line
        keeps its place and waits for you. Everything they hold is also on
        the <Link to="/settings">Settings</Link> page, if you would rather see it all at once.
      </p>

      <ul>
        <li>
          <strong>Beside the text.</strong> The font and its weight — Inter, Source Serif 4, or
          Source Code Pro, where every character takes up the same width — its size, whether spaces
          are marked and with what, the shape of the caret — block, box, line or underline — and
          whether it jumps to the next character or slides there. And the metronome: a beat to
          type to, anywhere from three a second to one every two seconds, as loud as you like. It
          waits until you first press a key or click — a browser plays no sound before that — and
          pauses when you leave the window. It is a help for the first lessons of a new letter
          rather than for good: skilled typing is not even, since easy pairs come quicker than
          awkward ones, and drilling to a beat has not been found to make anybody more accurate.
        </li>
        <li>
          <strong>Beside the keyboard.</strong> Which language you type in, and on which layout:
          QWERTY, Dvorak or Colemak for English; ЙЦУКЕН as Windows or a Mac has it, or the
          typewriter arrangement, for Russian; QWERTZ for German. Set the same one in your system.
          Then which
          of four drawings the board wears: flat keys,
          moulded keycaps, underlines with no key at all, or warm for your left hand and cool for
          your right. The first three colour a key by the finger that reaches it; the last by
          hand. Then three hints you can switch off: the letters on the keys, the finger
          colours, and the highlight on the next key. That last one steps back by itself for a
          key you already know — 85 or over in Learn, and the space bar, which a thumb finds
          without looking — and lights it only after a second’s pause: long enough for a finger
          that knows the way to get there first, and soon enough to rescue one that went
          looking. Once you no longer look at the board at all, <em>Only in Learn</em> puts it
          away in Practice and Race; the icon stays, so it is one press from coming back. Learn
          keeps it, because that is where a new letter shows you its key. And two sounds, both
          off by default: a soft click on correct keystrokes and a low thud on wrong ones, with
          one volume for the two.
        </li>
      </ul>

      <figure className={styles.fonts}>
        <span className={styles.face}>Inter</span>
        <span className={styles.specimen}>Touch to Type</span>

        <span className={styles.face}>Source Serif 4</span>
        <span className={styles.specimen} data-line-font="serif">Touch to Type</span>

        <span className={styles.face}>Source Code Pro</span>
        <span className={styles.specimen} data-line-font="mono">Touch to Type</span>
      </figure>

      <p>
        Those three hints are more or less the difficulty ladder of this app. Turn one off when you
        catch yourself not needing it any more — hiding the letters first is the classic move, and
        the board doesn’t shift when you do, so nothing moves under your hands. The switch in the
        header sets the theme: the screen icon follows your system’s own light or dark setting,
        which is where the page starts, and the sun and the moon keep it light or dark whatever
        the system says.
      </p>

      <p>
        What each of the two looks like is yours to pick under{' '}
        <Link to="/settings/appearance">Appearance</Link>: our own colours, or one of a few
        well-known editor themes — GitHub, Catppuccin, Solarized and Gruvbox, and Dracula for the
        dark. Wherever one of their colours was too faint to read comfortably, it is a shade
        darker or lighter here, so each of them reads as clearly as ours.
      </p>

      <h2 id="stats">What your statistics tell you</h2>

      <p>
        A session is written when a run ends — a finished lesson, a finished passage. The page is
        behind an account, because the numbers have to be kept somewhere that isn’t this browser.
      </p>

      <p>
        At the top is a calendar of the last twelve weeks, one square a day, and the longer you
        typed on a day, the stronger its colour — the legend beside it says how many minutes each
        shade is. There is no streak to keep, and nothing resets when you skip a day. A missed day
        costs you nothing: a little on many days teaches more than the same hours on a few. The
        filter doesn’t touch the calendar; it is everything you typed.
      </p>

      <p>
        Below the filter come two short lists rather than a
        chart: <b>Missed most</b> and <b>Slowest to reach</b>. Five keys each, and two orderings
        rather than one score — a key you keep mistyping and a key you keep hunting for are
        different problems, and only you know which of them is worth an evening. A key needs at
        least ten presses before it is judged. A press after more than five seconds of nothing
        isn’t timed — you had stopped typing rather than reached slowly — and neither is the
        first of a run, which had nothing to be timed from; each gets that key’s usual time
        instead, so it neither flatters the key nor sinks it. Under the lists
        are four charts — hits and typos by character and by session, speed over time split by
        mode, and how long you kept going — and you can filter all of it by mode, by keyboard
        and by date.
      </p>

      <p>
        The honest advice: don’t read them every day. Type for a week, then look. The two lists
        are the part that tells you what to do next.
      </p>

      <h2 id="account">With an account, or without</h2>

      <p>
        Without one, everything — your level, your letter scores, your settings — lives in this
        browser, and it lasts a year. That is enough to learn to touch-type. But a
        different laptop, a different browser, or a cleared history starts you back at level one,
        and statistics are only kept for an account.
      </p>

      <p>
        So if you intend to stick with
        this: <Link to="/authorization/sign-up">make an account</Link>. It takes an email address
        and nothing else, and you don’t start over: the first time you sign in on this browser,
        the level and letter scores it has kept in each course move into the account, along with
        your settings, and the browser lets go of its copy. Only what the account hasn’t started
        moves — a course the account already has keeps its own progress, and an account whose
        settings you have already changed keeps those. Already have
        one? <Link to="/authorization/sign-in">Sign in</Link>.
      </p>

      <h2 id="contact">Found a bug? Got an idea?</h2>

      <p>
        One person builds this, in the evenings, which means things get missed — a rough edge, a
        confusing screen, a mode that doesn’t do the obvious thing. If you hit one of those, or you
        wish it did something it doesn’t, write to <Email />. Genuinely: it is the fastest way for
        something to get fixed, and it is nice to know somebody is out there typing.
      </p>

      <p className={styles.sendOff}>Now go and type something. See you at level 28.</p>
    </section>
  );
};

export default English;
