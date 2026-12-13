import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import classnames from 'classnames';

import Link from '../Link';
import styles from './contents.module.scss';

export interface Section {
  // the id of a heading or a block on the page. `top` is the h1 by convention, so that arriving
  // at the page has somewhere to be marked too: a rail with nothing lit on it reads as broken
  id: string;
  label: string;
  // an entry that hangs under the one above it rather than standing beside it — /help's three
  // modes under the heading that introduces them
  nested?: boolean;
}

interface ContentsProps {
  // the page's sections in the order they appear in it, and the one place they are written
  // down: the links below and the spy that lights one of them read the same list. an id here
  // that no heading carries is an entry that never lights, and a section added to the page
  // without an entry here is one the rail cannot see — nothing but reading the page catches
  // either, so keep the list beside the markup it describes
  sections: Section[];
}

// the line a section has to have crossed for it to be the one being read. near the top of the
// window, because that is where the eye is once anybody has scrolled at all — and comfortably
// past the `scroll-margin-top` a heading lands at, so following one of these links marks it
const READING_LINE = 96;

// which section the reader is in: the last one to have crossed the line above. that is a
// question about where the page is now rather than about what just changed, which is why it is
// read off the scroll rather than out of an IntersectionObserver — three of /help's ids are mode
// blocks taller than the window, and an observer does not fire when a tall element's top edge
// crosses a line it is already straddling. the whole read is a rect per section, coalesced to
// one a frame, and only while somebody is actually scrolling.
//
// it is null on the server, where there is no window to measure against, so nothing is marked
// in the server markup and nothing has to agree with it on the way in
const useCurrentSection = (sections: Section[]) => {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const elements = sections
      .map(({ id }) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null);

    let frame = 0;

    const pick = () => {
      frame = 0;

      const passed = elements.filter(
        section => section.getBoundingClientRect().top <= READING_LINE,
      );

      setCurrent((passed.at(-1) ?? elements[0])?.id ?? null);
    };

    // one read per frame at most, however many scroll events the browser fires into it. a
    // request id is never 0, so it doubles as the "nothing queued" flag
    const queue = () => {
      frame ||= requestAnimationFrame(pick);
    };

    pick();

    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue, { passive: true });

    return () => {
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      cancelAnimationFrame(frame);
    };
  }, [sections]);

  return current;
};

// the contents, as a rail beside the prose rather than a row above it. the two pages that are
// read rather than typed at — /help and /privacy — are both long enough that "where am I in
// this" is a real question, and the room beside a column of prose is what a 1440px layout has
// spare. `.prose-page` and `.prose-rail` in static/styles/components/_prose.scss are the frame
const Contents = ({ sections }: ContentsProps) => {
  const { t } = useTranslation();
  const current = useCurrentSection(sections);

  return (
    <nav className={styles.contents} aria-label={t('contents.label')}>
      <p className={styles.label}>{t('contents.label')}</p>

      {sections.map(({ id, label, nested }) => (
        <Link
          key={id}
          to={`#${id}`}
          className={classnames(styles.link, {
            [styles.nested]: nested,
            [styles.current]: id === current,
          })}
          aria-current={id === current ? 'location' : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
};

export default Contents;
