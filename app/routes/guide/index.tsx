import type { ReactNode } from 'react';
import { Link } from 'react-router';
import {
  CalendarDays, Coffee, Eye, Gauge, Hand, MessageSquareText, Moon, Pointer, Target, TrendingUp,
  WholeWord, type LucideIcon,
} from 'lucide-react';

import { copy, pageMeta } from 'constants/meta';
import Button from 'components/Button';

import type { GuideSection } from 'constants/guide';
import type { Route } from './+types/index';

import styles from './guide.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.guide);

// where each card comes from. the page names no study, since it is advice rather than a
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

// the order the page reads in, which is also roughly the order a learner needs them: at the
// keyboard first, then how to practise, how often, and what happens over the weeks
const GROUPS = ['How to type', 'How to practise', 'How often', 'Over time'] as const;

// how to practise, rather than how the app works — that is /help, and the two link to each other.
// a card per piece of advice: the advice and why it works better than the other way, in two to
// four lines, under an icon that says which part of the craft it is about. short on purpose, and
// grouped rather than railed — eleven cards fit on a screen or two, so a contents list down the
// side would be longer than what it points at. a card names its group rather than a group listing
// its cards, so a card can't be left out of the page while the advice still links to it
interface Card {
  group: typeof GROUPS[number];
  icon: LucideIcon;
  title: string;
  text: ReactNode;
}

const CARDS: Record<GuideSection, Card> = {
  looking: {
    group: 'How to type',
    icon: Eye,
    title: 'Look down at first, then stop',
    text: 'While a key is new, a glance at your fingers helps you learn the reach. Then stop '
      + 'looking, even if it is slower for a while: looking always pays off sooner, which is '
      + 'why it is so hard to quit.',
  },
  hands: {
    group: 'How to type',
    icon: Hand,
    title: 'Trust your hands',
    text: 'Don’t memorise the layout. Rest your index fingers on the two keys with small bumps '
      + 'and let the feel guide you. Think of the word, not of which finger types it.',
  },
  fingers: {
    group: 'How to type',
    icon: Pointer,
    title: 'One key, one finger',
    text: 'Press each key with the same finger every time, even when a neighbour feels '
      + 'quicker. That consistency is what the fastest typists share, however many fingers '
      + 'they use.',
  },
  words: {
    group: 'How to type',
    icon: WholeWord,
    title: 'Real words, new text',
    text: 'Real words and fresh text train your fingers faster than rows of letters or the '
      + 'same text again. That is why lessons here are built from words, with drills of letter '
      + 'pairs in between.',
  },
  pace: {
    group: 'How to practise',
    icon: Gauge,
    title: 'Speed and accuracy apart',
    text: 'To get faster, type a little faster than is comfortable and accept the mistakes; '
      + 'then slow down a touch and clean them up. Push in Practice — it doesn’t touch your '
      + 'Learn scores.',
  },
  goals: {
    group: 'How to practise',
    icon: Target,
    title: 'Just past your best',
    text: 'Aim one or two words a minute above your best, not “as fast as I can”. A near goal '
      + 'works better, and straining for top speed only tenses your hands.',
  },
  sessions: {
    group: 'How often',
    icon: CalendarDays,
    title: 'A little every day',
    text: 'An hour a day beats long sittings: learners needed about 35 hours that way, against '
      + '50 in long blocks. Pause between lessons too — much of the progress happens in the '
      + 'pauses.',
  },
  rest: {
    group: 'How often',
    icon: Moon,
    title: 'Stop when you are tired',
    text: 'When the mistakes start piling up, stop for the day. Tiredness hides your skill but '
      + 'doesn’t take it away — it will be there tomorrow.',
  },
  body: {
    group: 'How often',
    icon: Coffee,
    title: 'Look after your hands',
    text: 'Take a five-minute break every hour: it eases the eyes, neck and shoulders without '
      + 'slowing you down. Fold the keyboard’s feet away to keep your wrists straight, and if '
      + 'anything aches, stop.',
  },
  plateaus: {
    group: 'Over time',
    icon: TrendingUp,
    title: 'When progress stalls',
    text: 'Speed grows fast at first and then slower — that is normal. If it stops for weeks, '
      + 'change something: push the pace, or work on the keys you miss most. A dip often comes '
      + 'just before a jump.',
  },
  keeping: {
    group: 'Over time',
    icon: MessageSquareText,
    title: 'Type blind everywhere',
    text: 'Touch type in messages and email too. Unused, the skill loses about 30% of its speed '
      + 'within months, and everyday typing is where people slip back into looking.',
  },
};

const ENTRIES = Object.entries(CARDS) as [GuideSection, Card][];

const Guide = () => (
  <section className={styles.guide}>
    <h1 id="top" className={styles.title}>How to learn to type</h1>

    <p className="prose-lead">What the research on learning to type says works, in short.</p>

    {GROUPS.map(group => (
      <section key={group} className={styles.group}>
        <h2 className={styles.kicker}>{group}</h2>

        <div className={styles.cards}>
          {ENTRIES.filter(([, card]) => card.group === group).map(([id, card]) => (
            <article key={id} id={id} className={styles.card}>
              <span className={styles.icon} aria-hidden="true"><card.icon /></span>
              <h3>{card.title}</h3>
              <p>{card.text}</p>
            </article>
          ))}
        </div>
      </section>
    ))}

    <p className={styles.door}>
      <Button to="/">Start a lesson</Button>
      <Link to="/help">How the app works</Link>
    </p>
  </section>
);

export default Guide;
