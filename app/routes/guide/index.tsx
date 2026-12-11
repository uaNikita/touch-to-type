import { Link } from 'react-router';

import { copy, pageMeta } from 'constants/meta';
import { GUIDE_SECTIONS } from 'constants/guide';
import Contents from 'components/Contents';

import type { Section } from 'components/Contents';
import type { Route } from './+types/index';

import styles from './guide.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.guide);

// a copy rather than the list itself: the rail takes a mutable array, and the list is `as const`
// so that its ids can be a type for the advice that links here
const SECTIONS: Section[] = [...GUIDE_SECTIONS];

interface Source {
  cite: string;
  href: string;
  // readable in full without a subscription, which is worth saying to somebody who wants to check
  free?: boolean;
}

// every study the page names, in the order of the alphabet. a figure on this page is the study's
// own: change one only against the paper, and a claim added without a line here is not one this
// page makes
const SOURCES: Source[] = [
  {
    cite: 'Baddeley, A. D., & Longman, D. J. A. (1978). The influence of length and frequency of '
      + 'training session on the rate of learning to type. Ergonomics, 21(8), 627–635.',
    href: 'https://doi.org/10.1080/00140137808931764',
  },
  {
    cite: 'Bönstrup, M., Iturrate, I., Thompson, R., Cruciani, G., Censor, N., & Cohen, L. G. '
      + '(2019). A rapid form of offline consolidation in skill learning. Current Biology, 29(8), '
      + '1346–1351.',
    href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6482074/',
    free: true,
  },
  {
    cite: 'Feit, A. M., Weir, D., & Oulasvirta, A. (2016). How we type: Movement strategies and '
      + 'performance in everyday typing. Proceedings of CHI 2016, 4262–4273.',
    href: 'https://doi.org/10.1145/2858036.2858233',
  },
  {
    cite: 'Galinsky, T. L., Swanson, N. G., Sauter, S. L., Hurrell, J. J., & Schleifer, L. M. '
      + '(2000). A field study of supplementary rest breaks for data-entry operators. Ergonomics, '
      + '43(5), 622–638.',
    href: 'https://doi.org/10.1080/001401300184297',
  },
  {
    cite: 'Gray, W. D., & Lindstedt, J. K. (2017). Plateaus, dips, and leaps: Where to look for '
      + 'inventions and discoveries during skilled performance. Cognitive Science, 41(7), '
      + '1838–1870.',
    href: 'https://doi.org/10.1111/cogs.12412',
  },
  {
    cite: 'Hedge, A., & Powers, J. R. (1995). Wrist postures while keyboarding: Effects of a '
      + 'negative slope keyboard system and full motion forearm supports. Ergonomics, 38(3), '
      + '508–517.',
    href: 'https://doi.org/10.1080/00140139508925122',
  },
  {
    cite: 'Liu, X., Crump, M. J. C., & Logan, G. D. (2010). Do you know where your fingers have '
      + 'been? Explicit knowledge of the spatial layout of the keyboard in skilled typists. '
      + 'Memory & Cognition, 38(4), 474–484.',
    href: 'https://doi.org/10.3758/MC.38.4.474',
  },
  {
    cite: 'Logan, G. D., & Crump, M. J. C. (2011). Hierarchical control of cognitive processes: '
      + 'The case for skilled typewriting. The Psychology of Learning and Motivation, 54, 1–27.',
    href: 'https://doi.org/10.1016/B978-0-12-385527-5.00001-2',
  },
  {
    cite: 'McLean, G. N. (1978). Teaching typewriting (Rapid Reader No. 3). Delta Pi Epsilon. '
      + 'ERIC ED150329.',
    href: 'https://files.eric.ed.gov/fulltext/ED150329.pdf',
    free: true,
  },
  {
    cite: 'Newell, A., & Rosenbloom, P. S. (1981). Mechanisms of skill acquisition and the law of '
      + 'practice. In J. R. Anderson (Ed.), Cognitive skills and their acquisition (pp. 1–55). '
      + 'Erlbaum.',
    href: 'https://doi.org/10.4324/9780203728178',
  },
  {
    cite: 'Pan, S. C., & Rickard, T. C. (2015). Sleep and motor learning: Is there room for '
      + 'consolidation? Psychological Bulletin, 141(4), 812–834.',
    href: 'https://doi.org/10.1037/bul0000009',
  },
  {
    cite: 'Walker, M. P., Brakefield, T., Morgan, A., Hobson, J. A., & Stickgold, R. (2002). '
      + 'Practice with sleep makes perfect: Sleep-dependent motor skill learning. Neuron, 35(1), '
      + '205–211.',
    href: 'https://doi.org/10.1016/S0896-6273(02)00746-8',
  },
  {
    cite: 'West, L. J. (1974). Implications of research for teaching typewriting (2nd ed., '
      + 'Research Bulletin No. 4). Delta Pi Epsilon. ERIC ED107884.',
    href: 'https://files.eric.ed.gov/fulltext/ED107884.pdf',
    free: true,
  },
  {
    cite: 'Yamaguchi, M., & Logan, G. D. (2016). Pushing typists back on the learning curve: '
      + 'Memory chunking in the hierarchical control of skilled typewriting. Journal of '
      + 'Experimental Psychology: Learning, Memory, and Cognition, 42, 1919–1936.',
    href: 'https://doi.org/10.1037/xlm0000288',
  },
  {
    cite: 'Yechiam, E., Erev, I., Yehene, V., & Gopher, D. (2003). Melioration and the transition '
      + 'from touch-typing training to everyday use. Human Factors, 45(4), 671–684.',
    href: 'https://yeldad.net.technion.ac.il/files/2016/12/type.pdf',
    free: true,
  },
];

// how to practise, rather than how the app works — that is /help, and the two link to each other.
// it is written in /help's voice, and held to a stricter rule: every claim is a study's, named
// where it is made and listed at the bottom, and the familiar advice is said only as far as the
// studies bear it out. where they disagree with it (sleep, plateaus, never looking down), the page
// says what the studies say
const Guide = () => (
  <div className="prose-page">
    <section className={`prose ${styles.guide}`}>
      <h1 id="top">How to learn to type</h1>

      <p className="prose-lead">
        Learning to type is one of the best-studied skills there is. Typing classrooms ran
        experiments on thousands of students for decades, and psychologists still study typists
        to understand how hands learn anything at all. This page is what that work says, put so
        you can use it tonight.
      </p>

      <p>
        Every claim names the study it comes from, and the full list is at the bottom. Where the
        advice everybody repeats turns out to be only half true, this page says so — the true half
        is usually more useful anyway.
      </p>

      <h2 id="looking">Look down at first, then stop on purpose</h2>

      <p>
        The advice everyone gives is never to look at the keyboard. The research is kinder than
        that, and more useful. Leonard West, who spent a career gathering the classroom studies,
        wrote that watching your fingers is how a beginner learns to make a clean, confident
        reach, and that demanding touch typing from the very first minute is an impossible demand:
        it makes every movement hesitant, and puts off the day the keys can be felt rather than
        seen (West, 1974). Teachers who taped over the keys or blindfolded their classes made
        learning worse, not better (McLean, 1978).
      </p>

      <p>
        So while a key is new, a glance down as your finger finds it is fine. The keyboard on the
        screen here does the same job without your eyes leaving the line: it lights the key you
        need and colours the finger that owns it, and once a key is yours it waits for you to
        hesitate before it lights it at all.
      </p>

      <p>
        The catch is what comes after. Looking pays off at once, and touch typing doesn’t — not
        yet. Experienced computer users asked to type without looking lost about 90% of their
        speed at first (Yechiam and colleagues, 2003). That gap is why so many people finish a
        typing course and drift back to their old way. In the same study, the people who were
        nudged to keep their eyes on the screen kept touch typing, and two weeks later scored 30%
        higher at it than the ones who weren’t.
      </p>

      <p>
        <strong>So: look while a reach is new, and stop as soon as it isn’t</strong>, even though
        it is slower. The slowness is the price of the better way, and you only pay it once.
      </p>

      <h2 id="hands">Let your hands know where the keys are</h2>

      <p>
        You don’t need to memorise a picture of the keyboard, and it wouldn’t help much. Skilled
        typists asked to place keys on a keyboard they could only imagine did it badly — slower
        and further off than when they could see one, or simply type the letters (Liu, Crump and
        Logan, 2010). The knowledge is real. It lives in the fingers rather than in anything you
        could say out loud.
      </p>

      <p>
        Once the fingers know, thinking about them gets in the way. Typists who typed 80 words a
        minute dropped to 14, and got a third of the words wrong, when they were asked to type
        only the letters belonging to one hand — because to do that, they had to stop and work out
        which hand each letter belongs to (Logan and Crump, 2011). Think of the word, and let the
        fingers spell it.
      </p>

      <p>
        What the fingers do lean on is the feel of the keys. Take the keycaps off and the same
        typists slowed down badly: the gap between keystrokes grew by three quarters (Logan and
        Crump, 2011). That is what the small bumps on F and J are for — А and О on a Russian
        layout, the same two keys. Find them with your index fingers, rest the others beside
        them, and let your hands tell you where you are.
      </p>

      <h2 id="fingers">Give every key one finger, and keep it</h2>

      <p>
        Plenty of people type fast without ever taking a course. When Anna Feit and her colleagues
        recorded everyday typists in 2016, some who used only a few fingers reached speeds usually
        credited to touch typists. What the fast ones had in common wasn’t the number of fingers.
        It was three habits: each letter was always pressed by the same finger, the next finger
        was already on its way before the current key went down, and the hands themselves barely
        moved (Feit, Weir and Oulasvirta, 2016).
      </p>

      <p>
        Touch typing builds all three in from the start — one finger for each key, and every
        finger setting out from the same home row. And the self-taught typists, even the fast
        ones, spent about twice as much of their time looking at the keyboard: 41% of it, against
        20% for touch typists. That is the real prize. Your eyes stay on what you are writing.
      </p>

      <p>
        So when you catch a finger borrowing a neighbour’s key because it feels quicker today,
        give the key back. Doing it the same way every time is what turns into speed.
      </p>

      <h2 id="words">Practise on real words, and on new ones</h2>

      <p>
        Typing classes used to open with rows of nonsense — <b>frf juj frf</b>. Every study that
        compared it with real words found the words worked better, and nonsense was fine only for
        the first few seconds at a brand-new key (West, 1974). The reason is how skilled typing
        runs: you think a word, and your fingers take it from there, letter by letter, without
        being told (Logan and Crump, 2011). Letter strings you type again and again become chunks,
        handled as one unit rather than letter by letter (Yamaguchi and Logan, 2016) — which is
        why{' '}
        <b>th</b> and <b>ing</b> start to feel like single keys.
      </p>

      <p>
        Two things in this app follow from that. Learn builds every lesson out of real words, which
        is why it starts you on five letters rather than two: with fewer, there would hardly be a
        word to make a lesson from. And Practice gives you a different passage each time rather
        than the same one again, because practice on fresh text beats retyping the old (West,
        1974).
      </p>

      <h2 id="pace">Practise speed and accuracy separately</h2>

      <p>
        This is the finding that surprises people most. Across dozens of studies and thousands of
        students, how fast somebody types says next to nothing about how accurately: fast typists
        turn up at every level of accuracy, and accurate ones at every speed. West’s conclusion was
        that they are two different skills, and need two different kinds of practice (West, 1974).
      </p>

      <p>
        <strong>Speed comes from pushing.</strong> It grows as each movement crowds closer to the
        next, and you only find the way to do that by typing a little faster than is comfortable
        — and making mistakes while you do. In West’s words, a learner who doesn’t make many
        errors during speed practice isn’t typing fast enough to benefit from it.
      </p>

      <p>
        <strong>Accuracy comes from easing off.</strong> Drop back a couple of words a minute
        below the speed you just pushed to, and clean it up there — West’s mark for clean was no
        more than two errors a minute. Then push again.
      </p>

      <p>
        Here, Learn is the accuracy half: a letter opens up once the ones before it land reliably
        and without hunting, so type there at the pace where the misses stop. Practice is the
        place to push — a passage now and then at a pace you can’t quite hold, typos and all.
        Nothing you do in Practice touches your scores in Learn.
      </p>

      <h2 id="goals">Aim one or two words a minute past your best</h2>

      <p>
        A specific target beats trying your best, in typing as in most things people learn. West
        recommended a goal just one or two words a minute above your previous best, for two
        reasons: near goals work better than distant ones, and “as fast as you possibly can”
        tightens the very muscles that are supposed to be moving (West, 1974).
      </p>

      <p>
        The other half is knowing straight away whether you made it. That is what the figures
        after every finished lesson and passage are for, with the arrow beside them: not a grade,
        just where you are against where you have been.
      </p>

      <h2 id="sessions">Practise a little every day</h2>

      <p>
        In the 1970s Britain’s Post Office had to teach its postmen to type postcodes, and Alan
        Baddeley and D. J. A. Longman used the chance to find out how long a session should be.
        Groups trained for one or two hours, once or twice a day. The postmen who did one hour a
        day learned the keyboard in about 35 hours of practice; those who did two two-hour
        sessions a day needed about 50. After 60 hours, the one-hour group typed faster and more
        accurately than the other group did after 80 (Baddeley and Longman, 1978).
      </p>

      <p>
        The twist is how it felt. The one-hour group liked their schedule least: they resented
        spending twelve weeks on what colleagues learned in three. Spread-out practice feels
        slower and works better. If you have a free weekend, split it rather than spend it.
      </p>

      <p>
        The same is true inside a sitting. When people practised a short sequence of keys over and
        over, most of their improvement turned up in the ten-second rests between rounds rather
        than during the typing itself (Bönstrup and colleagues, 2019). A breath between lessons
        is part of the practice, not a gap in it.
      </p>

      <h2 id="rest">Stop when you are tired — you lose nothing</h2>

      <p>
        You may have read that sleep makes a skill better overnight. A much-cited study found a
        typing-like finger sequence about a fifth faster after a night’s sleep (Walker and
        colleagues, 2002). But when the studies were pooled — 34 papers, nearly 1,300 people —
        the overnight boost disappeared once time of day and tiredness were taken into account
        (Pan and Rickard, 2015). Much of what looked like sleep adding skill was the evening’s
        tiredness wearing off.
      </p>

      <p>
        Read the right way round, that is good news. Tiredness hides skill you already have; it
        doesn’t take it away. When the misses start piling up, stop for the day. What you have
        learned will still be there tomorrow.
      </p>

      <h2 id="body">Look after the hands doing the learning</h2>

      <p>
        Short breaks are good for more than learning. When data-entry clerks added four
        five-minute breaks to their working day, they reported less eye soreness, less blurred
        vision and less discomfort in the upper body — and typed just as much, just as accurately
        (Galinsky and colleagues, 2000).
      </p>

      <p>
        The keyboard’s angle matters too. Raising its back on the little feet bends your wrists
        backwards for every key you press. Tilting a keyboard the other way, slightly away from
        the typist, brought wrists that were bent back by about 13 degrees to almost straight
        (Hedge and Powers, 1995). You can’t tilt a laptop, but anyone can fold the feet away.
      </p>

      <p>And if your hands or wrists ache, stop. Pain is not part of the method.</p>

      <h2 id="plateaus">When the number stops moving</h2>

      <p>
        Everyone’s speed climbs fast at first and then more slowly, and it is supposed to. Early
        on there are a hundred small things to get better at, and each one shows; later there are
        fewer left, and each takes longer. It is much easier to go from 20 words a minute to 30
        than from 70 to 80 (McLean, 1978). The same curve turns up in nearly every skill anyone
        has measured (Newell and Rosenbloom, 1981). A climb that slows down is that curve, not
        you.
      </p>

      <p>
        A real plateau — weeks with nothing moving at all — is different, and it is a signal
        rather than a verdict. Researchers who study skill describe a plateau as steady
        performance that isn’t yet your best, and find that it ends when the person tries a new
        way of doing things: often with a dip first, while the new way is still clumsy, and then a
        leap past the old level (Gray and Lindstedt, 2017). Typing teachers said the same in their
        own words: a long plateau in speed means changing the method, not trying harder at the
        same one (McLean, 1978).
      </p>

      <p>
        In practice that means a few runs in Practice pushed faster than is comfortable, as
        above, and messy on purpose. If you have an account, your statistic page lists the keys
        you miss most and the ones you are slowest to reach — give those their own attention. And
        if a change makes you slower for a few days, that may be the dip before the leap.
      </p>

      <h2 id="keeping">The last step is the rest of your typing</h2>

      <p>
        A skill you stop using fades. Baddeley and Longman’s postmen, tested one, three and nine
        months after their training ended, had lost about 30% of their speed (Baddeley and
        Longman, 1978). And Yechiam’s study found where touch typing is most often lost: not
        during the course, but afterwards, when everyday typing tempts people back to the old,
        quick way (Yechiam and colleagues, 2003).
      </p>

      <p>
        So take it with you. Write your next message without looking, slowly if you must. The
        study’s advice was to keep at it until touch typing beats your old way in your everyday
        typing, not just in lessons — and from that point on it rewards itself.
      </p>

      <p className={styles.door}>
        <Link to="/">Start a lesson</Link>
      </p>

      <h2 id="sources">Sources</h2>

      <p>
        In the order of the alphabet. The ones marked free can be read in full without a
        subscription; the rest link to the publisher, where the summary at least is free.
      </p>

      <ul className={styles.sources}>
        {SOURCES.map(({ cite, href, free }) => (
          <li key={href}>
            <a href={href} rel="noreferrer">{cite}</a>
            {free && <span className={styles.free}> Free to read.</span>}
          </li>
        ))}
      </ul>
    </section>

    <div className="prose-rail"><Contents sections={SECTIONS} /></div>
  </div>
);

export default Guide;
