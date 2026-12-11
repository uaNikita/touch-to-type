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
}

// every study the page rests on, in the order of the alphabet. a figure on this page is the study's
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
  },
];

// how to practise, rather than how the app works — that is /help, and the two link to each other.
// short on purpose: each section is the advice and why it works better than the alternative, in
// a sentence or two. the studies stay out of the prose and are listed at the bottom, and a claim
// without a study there is not one this page makes
const Guide = () => (
  <div className="prose-page">
    <section className={`prose ${styles.guide}`}>
      <h1 id="top">How to learn to type</h1>

      <p className="prose-lead">
        What the research on learning to type says works, in short. The studies are listed at
        the bottom.
      </p>

      <h2 id="looking">Look down at first, then stop</h2>

      <p>
        While a key is new, glance down as your finger finds it: a reach you can see is learned
        faster than one made blind. Once it isn’t new, stop looking, even though that is slower
        for a while. Looking always pays off sooner, and that is exactly why people who keep doing
        it never switch to touch typing.
      </p>

      <h2 id="hands">Trust your hands, not a picture of the keyboard</h2>

      <p>
        Don’t memorise the layout. Rest your index fingers on the bumps of F and J — А and О on a
        Russian layout — and let the feel of the keys guide you: even fast typists can’t say where
        the keys are, because their fingers know. Think of the word rather than the fingers;
        thinking about which finger to use slows typing several times over.
      </p>

      <h2 id="fingers">One key, one finger, every time</h2>

      <p>
        Press each key with the same finger every time, even when a neighbour feels quicker. That
        consistency is what the fastest typists share, however many fingers they use.
      </p>

      <h2 id="words">Practise on real words</h2>

      <p>
        Type real words, and new text rather than the same text again. Both train your fingers
        faster than rows of letters or repetition, which is why every lesson here is made of
        words.
      </p>

      <h2 id="pace">Train speed and accuracy apart</h2>

      <p>
        They are separate skills. To get faster, type a little faster than is comfortable and
        accept the mistakes; then slow down by a couple of words a minute and clean them up. Here,
        Learn is for accuracy and Practice is for pushing — Practice doesn’t touch your Learn
        scores.
      </p>

      <h2 id="goals">Aim just past your best</h2>

      <p>
        Aim for one or two words a minute above your best rather than “as fast as I can”. A near,
        specific goal works better, and straining for top speed tenses the muscles that need to
        move.
      </p>

      <h2 id="sessions">A little every day</h2>

      <p>
        An hour a day beats long sittings: that way the keyboard took about 35 hours of practice
        to learn, against about 50 in two-hour sessions twice a day. Spread-out practice feels
        slower and works better. Pause between lessons too — much of the improvement happens in
        the rests.
      </p>

      <h2 id="rest">Stop when you are tired</h2>

      <p>
        When the mistakes start piling up, stop for the day. Tiredness hides skill without taking
        it away, and it will be there tomorrow.
      </p>

      <h2 id="body">Look after your hands</h2>

      <p>
        Take a five-minute break every hour: it eases the eyes, neck and shoulders without slowing
        the work. Fold the keyboard’s feet away so your wrists stay straight. If anything aches,
        stop.
      </p>

      <h2 id="plateaus">When progress stalls</h2>

      <p>
        Speed grows fast at first and then more slowly, in any skill. If it stops for weeks,
        change something rather than trying harder at the same thing: push the pace, or work on
        the keys you miss most. A dip while you try a new way often comes just before a jump.
      </p>

      <h2 id="keeping">Type blind everywhere</h2>

      <p>
        Touch type outside the lessons too, in messages and email. Unused, the skill loses about
        30% of its speed within months, and everyday typing is where people slip back into
        looking.
      </p>

      <p className={styles.door}>
        <Link to="/">Start a lesson</Link>
      </p>

      <h2 id="sources">Sources</h2>

      <ul className={styles.sources}>
        {SOURCES.map(({ cite, href }) => (
          <li key={href}><a href={href} rel="noreferrer">{cite}</a></li>
        ))}
      </ul>
    </section>

    <div className="prose-rail"><Contents sections={SECTIONS} /></div>
  </div>
);

export default Guide;
