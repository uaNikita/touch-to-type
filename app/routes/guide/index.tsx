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

// where each section comes from. the page names no study, since it is advice rather than a
// paper, but every figure on it is a study's own: change one only against the paper, and a
// claim with no line here is not one this page makes
//
// looking    West 1974, Implications of research for teaching typewriting (ERIC ED107884);
//            McLean 1978, Teaching typewriting (ERIC ED150329); Yechiam, Erev, Yehene and
//            Gopher 2003, Human Factors 45(4) 671–684
// hands      Liu, Crump and Logan 2010, doi:10.3758/MC.38.4.474; Logan and Crump 2011,
//            doi:10.1016/B978-0-12-385527-5.00001-2 (80 → 14 wpm typing one hand's letters)
// fingers    Feit, Weir and Oulasvirta 2016, CHI, doi:10.1145/2858036.2858233
// words      West 1974; Yamaguchi and Logan 2016, doi:10.1037/xlm0000288
// pace       West 1974 (speed and accuracy uncorrelated, force the rate, back off 2 wpm)
// goals      West 1974 (1–2 wpm above the best rate)
// sessions   Baddeley and Longman 1978, doi:10.1080/00140137808931764 (34.9 h at 1 h a day
//            against 49.7 h at 2 × 2 h); Bönstrup et al. 2019, doi:10.1016/j.cub.2019.02.049
// rest       Pan and Rickard 2015, doi:10.1037/bul0000009 (sleep adds nothing once
//            tiredness and time of day are accounted for)
// body       Galinsky et al. 2000, doi:10.1080/001401300184297; Hedge and Powers 1995,
//            doi:10.1080/00140139508925122
// plateaus   McLean 1978; Newell and Rosenbloom 1981 (the law of practice); Gray and
//            Lindstedt 2017, doi:10.1111/cogs.12412
// keeping    Baddeley and Longman 1978 (~30% of speed lost after 1–9 months); Yechiam 2003

// how to practise, rather than how the app works — that is /help, and the two link to each other.
// short on purpose: each section is the advice and why it works better than the alternative, in
// a sentence or two. the studies behind it are the comment above, not part of the page
const Guide = () => (
  <div className="prose-page">
    <section className={`prose ${styles.guide}`}>
      <h1 id="top">How to learn to type</h1>

      <p className="prose-lead">
        What the research on learning to type says works, in short.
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
    </section>

    <div className="prose-rail"><Contents sections={SECTIONS} /></div>
  </div>
);

export default Guide;
