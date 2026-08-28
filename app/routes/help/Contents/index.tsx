import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import classnames from 'classnames';

import styles from './contents.module.scss';

// the page's own map, and the one place its sections are written down: the links below and the
// spy that lights one of them read the same list. every id here is a heading or a mode block in
// routes/help/index.tsx, and a section added there without an entry here is one the rail cannot
// see — nothing but reading the page catches that, so keep the two in step.
//
// `top` is the h1 rather than a section of its own, so that arriving at the page has somewhere
// to be marked too: a rail with nothing lit on it reads as a rail that is broken
const SECTIONS = [
  { id: 'top', label: 'How this works' },
  { id: 'basics', label: 'The basics' },
  { id: 'modes', label: 'The three modes' },
  { id: 'learn', label: 'Learn', mode: true },
  { id: 'practice', label: 'Practice', mode: true },
  { id: 'race', label: 'Race', mode: true },
  { id: 'numbers', label: 'The numbers' },
  { id: 'settings', label: 'Settings' },
  { id: 'stats', label: 'Your stats' },
  { id: 'account', label: 'Your account' },
  { id: 'contact', label: 'Bugs and ideas' },
];

// the line a section has to have crossed for it to be the one being read. near the top of the
// window, because that is where the eye is once anybody has scrolled at all — and comfortably
// past the `scroll-margin-top` a heading lands at, so following one of these links marks it
const READING_LINE = 96;

// which section the reader is in: the last one to have crossed the line above. that is a
// question about where the page is now rather than about what just changed, which is why it is
// read off the scroll rather than out of an IntersectionObserver — three of these ids are mode
// blocks taller than the window, and an observer does not fire when a tall element's top edge
// crosses a line it is already straddling. the whole read is ten rects, coalesced to one a
// frame, and only while somebody is actually scrolling.
//
// it is null on the server, where there is no window to measure against, so nothing is marked
// in the server markup and nothing has to agree with it on the way in
const useCurrentSection = () => {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const sections = SECTIONS
      .map(({ id }) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null);

    let frame = 0;

    const pick = () => {
      frame = 0;

      const passed = sections.filter(
        section => section.getBoundingClientRect().top <= READING_LINE,
      );

      setCurrent((passed.at(-1) ?? sections[0])?.id ?? null);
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
  }, []);

  return current;
};

// the contents, as a rail beside the prose rather than a row above it. this page is long enough
// that "where am I in it" is a real question, and the room to the right of a 72ch measure is
// what a 1440px layout has spare — see help.module.scss for how the two are placed
const Contents = () => {
  const current = useCurrentSection();

  return (
    <nav className={styles.contents} aria-label="On this page">
      <p className={styles.label}>On this page</p>

      {SECTIONS.map(({ id, label, mode }) => (
        <Link
          key={id}
          to={`#${id}`}
          className={classnames(styles.link, {
            [styles.mode]: mode,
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
