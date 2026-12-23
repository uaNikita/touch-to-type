import { useTranslation } from 'react-i18next';
import {
  CalendarDays, Coffee, Eye, Gauge, Hand, MessageSquareText, Moon, Pointer, Target, TrendingUp,
  WholeWord, type LucideIcon,
} from 'lucide-react';

import Link from 'components/Link';
import { pageMeta } from 'constants/meta';
import Button from 'components/Button';
import { readable } from 'components/KeyboardNeeded/keyboardless';

import type { GuideSection } from 'constants/guide';
import type { Route } from './+types/index';

import styles from './guide.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'guide');

// advice is something to read on the way somewhere, so a phone is shown it rather than the notice
export const handle = readable;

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
const GROUPS = ['type', 'practise', 'often', 'time'] as const;

// how to practise, rather than how the app works — that is /help, and the two link to each other.
// a card per piece of advice: the advice and why it works better than the other way, in two to
// four lines, under an icon that says which part of the craft it is about. short on purpose, and
// grouped rather than railed — eleven cards fit on a screen or two, so a contents list down the
// side would be longer than what it points at. a card names its group rather than a group listing
// its cards, so a card can't be left out of the page while the advice still links to it.
//
// the words are under `guide` in the message files rather than in a page per language, as /help
// is: a card is two to four plain lines with nothing inside them, which is a short string
interface Card {
  group: typeof GROUPS[number];
  icon: LucideIcon;
}

const CARDS: Record<GuideSection, Card> = {
  looking: { group: 'type', icon: Eye },
  hands: { group: 'type', icon: Hand },
  fingers: { group: 'type', icon: Pointer },
  words: { group: 'type', icon: WholeWord },
  pace: { group: 'practise', icon: Gauge },
  goals: { group: 'practise', icon: Target },
  sessions: { group: 'often', icon: CalendarDays },
  rest: { group: 'often', icon: Moon },
  body: { group: 'often', icon: Coffee },
  plateaus: { group: 'time', icon: TrendingUp },
  keeping: { group: 'time', icon: MessageSquareText },
};

const ENTRIES = Object.entries(CARDS) as [GuideSection, Card][];

const Guide = () => {
  const { t } = useTranslation();

  return (
    <section className={styles.guide}>
      <h1 id="top" className={styles.title}>{t('guide.title')}</h1>

      <p className="prose-lead">{t('guide.lead')}</p>

      {GROUPS.map(group => (
        <section key={group} className={styles.group}>
          <h2 className={styles.kicker}>{t(`guide.groups.${group}`)}</h2>

          <div className={styles.cards}>
            {ENTRIES.filter(([, card]) => card.group === group).map(([id, card]) => (
              <article key={id} id={id} className={styles.card}>
                <span className={styles.icon} aria-hidden="true"><card.icon /></span>
                <h3>{t(`guide.cards.${id}.title`)}</h3>
                <p>{t(`guide.cards.${id}.text`)}</p>
              </article>
            ))}
          </div>
        </section>
      ))}

      <p className={styles.door}>
        <Button to="/">{t('guide.start')}</Button>
        <Link to="/help">{t('guide.how')}</Link>
      </p>
    </section>
  );
};

export default Guide;
