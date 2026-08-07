import { Fragment } from 'react';
import classNames from 'classnames';

import { useSelector } from 'store/react';

import type { ReactNode } from 'react';

import styles from './typing-text.module.scss';

interface TypingTextProps {
  // the text split at the caret
  typed: string;
  rest: string;
  // Race hides it between the countdown and the finish — a text on screen nobody is typing yet
  caret?: boolean;
  // Game shows one short word rather than a line of prose
  centred?: boolean;
  // what to show when there is nothing to type: a loader, or a sentence saying why
  children?: ReactNode;
}

// splitting on a capture group keeps the separators, so ordinary text stays in whole strings
// and only whitespace becomes an element — a 200-character passage is a handful of nodes.
//
// the <wbr> is load-bearing: the space itself is replaced by a mark, so without it the line has
// no break opportunity at all and a practice text runs off the side of its column.
//
// don't go back to building an html string for dangerouslySetInnerHTML — a module's class names
// are build-time hashes, and nothing outside this file can know them
const nodes = (text: string) => text.split(/([ \n])/).map((part, index) => {
  const key = `${index}-${part}`;

  if (part === ' ') {
    return (
      <Fragment key={key}>
        <span className={styles.space}>·</span>
        <wbr />
      </Fragment>
    );
  }

  if (part === '\n') {
    return (
      <Fragment key={key}>
        <span className={styles.enter}>↵</span>
        <br />
      </Fragment>
    );
  }

  return <Fragment key={key}>{part}</Fragment>;
});

// the typing surface, and the one place it is drawn — all four modes render through this. when
// they each rolled their own, Race's was plain spans and the hidden-characters setting quietly
// did nothing there. see typing-text.module.scss for what the block looks like and why
const TypingText = ({ typed, rest, caret = true, centred, children }: TypingTextProps) => {
  const hiddenChars = useSelector(({ user }) => user.hiddenChars);

  const body = (typed || rest)
    ? (
      <>
        <span className={styles.typed}>{nodes(typed)}</span>

        {caret && <span className={styles.caret} />}

        <span>{nodes(rest)}</span>
      </>
    )
    : children;

  return (
    <div
      className={classNames(styles.root, {
        [styles.marks]: hiddenChars,
        [styles.centred]: centred,
      })}
    >
      {body}
    </div>
  );
};

export default TypingText;
