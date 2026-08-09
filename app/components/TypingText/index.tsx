import { Fragment, useEffect, useRef, useState } from 'react';
import classNames from 'classnames';

import { useSelector } from 'store/react';
import ContextualSettings from 'components/ContextualSettings';
import LineSettings from 'components/LineSettings';

import type { ReactNode } from 'react';
import type { LineSettings as Line } from 'constants/defaultState';
import type { TypingSurface } from 'components/useTypingLoop';

import styles from './typing-text.module.scss';

interface TypingTextProps {
  // the text split at the caret
  typed: string;
  rest: string;
  // Race hides it between the countdown and the finish — a text on screen nobody is typing yet
  caret?: boolean;
  // Game shows one short word rather than a line of prose
  centred?: boolean;
  // the gear beside the line, which every mode wants and the options page's own preview must
  // not have: the settings it opens are the ones that page is already showing
  settings?: boolean;
  // the focus gate, from `useTypingLoop`: the line takes the keystrokes only while it holds
  // focus, and says so over the text when it does not. absent for Game and Race, which listen
  // on `document` for as long as their round lasts
  surface?: TypingSurface;
  // what to show when there is nothing to type: a loader, or a sentence saying why
  children?: ReactNode;
}

// where the caret sits, in the coordinates of the line's own box. only the smooth mode needs
// it: the jumping caret is the character itself, drawn in place
interface CaretBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const whitespaceMarks: Record<Line['whitespaceMark'], string> = {
  bar: '|',
  bullet: '·',
};

// written out rather than indexed by the setting, so that renaming a class in the stylesheet
// is a compiler error here instead of a caret that silently stops being drawn
const caretShapes: Record<Line['caret'], string> = {
  line: styles.caretLine,
  block: styles.caretBlock,
  box: styles.caretBox,
  underline: styles.caretUnderline,
};

// splitting on a capture group keeps the separators, so ordinary text stays in whole strings
// and only whitespace becomes an element — a 200-character passage is a handful of nodes.
//
// the <wbr> is load-bearing: the space itself is replaced by a mark, so without it the line has
// no break opportunity at all and a practice text runs off the side of its column.
//
// don't go back to building an html string for dangerouslySetInnerHTML — a module's class names
// are build-time hashes, and nothing outside this file can know them
const nodes = (text: string, mark: string) => text.split(/([ \n])/).map((part, index) => {
  const key = `${index}-${part}`;

  if (part === ' ') {
    return (
      <Fragment key={key}>
        <span className={styles.space}>{mark}</span>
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
// did nothing there. see typing-text.module.scss for what the block looks like and why.
//
// the caret wraps the character the line is waiting for rather than sitting between two spans,
// which is what lets one setting choose between a hairline, a filled block, a box and an
// underline: all four are that character painted differently
const TypingText = ({
  typed, rest, caret = true, centred, settings = true, surface, children,
}: TypingTextProps) => {
  const line = useSelector(({ user }) => user.line);

  const {
    font, weight, whitespace, whitespaceMark, caretMovement,
  } = line;

  // the mark is always in the markup and only ever hidden, so switching it off does not reflow
  // the line — see the stylesheet
  const mark = whitespaceMarks[whitespaceMark];
  const smooth = caretMovement === 'smooth';

  // the character under the caret, and what follows it
  const current = rest.slice(0, 1);
  const ahead = rest.slice(1);

  const hostRef = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<CaretBox | null>(null);

  // a caret that slides has to be taken out of the flow, so the smooth mode measures the
  // character it is on and draws a copy of it over the top. the jumping mode needs none of
  // this: the character in the line is the caret.
  //
  // measuring on every keystroke is what keeps it right through a line wrap, a resize and the
  // web font arriving — the box is the character's own, so there is nothing to keep in step
  useEffect(() => {
    const element = hostRef.current;

    if (!smooth || !element) {
      setBox(null);

      return undefined;
    }

    const measure = () => setBox({
      left: element.offsetLeft,
      top: element.offsetTop,
      width: element.offsetWidth,
      height: element.offsetHeight,
    });

    measure();

    window.addEventListener('resize', measure);

    // Inter and Source Serif 4 are fetched, so the first measurement can be of the fallback
    document.fonts?.ready.then(measure).catch(() => {});

    return () => window.removeEventListener('resize', measure);
  }, [smooth, typed, rest, font, weight, mark]);

  const shape = caretShapes[line.caret];

  const caretNode = () => {
    // nothing left to type: the caret has no character to be, so it is the bare mark it has
    // always been, sitting after the last one
    if (!current) {
      return <span className={classNames(styles.caret, styles.caretEnd)} />;
    }

    if (!smooth) {
      return (
        <span className={classNames(styles.caret, shape)}>
          {nodes(current, mark)}
        </span>
      );
    }

    return (
      <>
        <span ref={hostRef} className={classNames({ [styles.hidden]: !!box })}>
          {nodes(current, mark)}
        </span>

        {box && (
          <span
            className={classNames(styles.caret, shape, styles.sliding)}
            style={{
              transform: `translate(${box.left}px, ${box.top}px)`,
              width: box.width,
              height: box.height,
            }}
          >
            {nodes(current, mark)}
          </span>
        )}
      </>
    );
  };

  // a focusable box rather than a field: nothing here is edited, and a real input would bring an
  // editing caret and a screen reader announcing a value that is not one. `application` is the
  // honest role — every key belongs to the drill, which is exactly what it asks a screen reader
  // to assume. the click that focuses it is the browser's own: a `tabIndex` element takes focus
  // on mousedown, so there is no handler here to keep in step with the Enter the hook listens for
  const focusable = surface && {
    ref: surface.ref,
    tabIndex: 0,
    role: 'application',
    'aria-label': 'Typing area',
  };

  const body = (typed || rest)
    ? (
      <>
        <span className={styles.typed}>{nodes(typed, mark)}</span>

        {caret ? caretNode() : nodes(current, mark)}

        <span>{nodes(ahead, mark)}</span>
      </>
    )
    : children;

  return (
    <div className={styles.wrap}>
      {settings && (
        <ContextualSettings title="How the text looks">
          <LineSettings />
        </ContextualSettings>
      )}

      <div
        {...focusable}
        data-line-font={font}
        className={classNames(styles.root, {
          [styles.marks]: whitespace,
          [styles.bold]: weight === 600,
          [styles.centred]: centred,
        })}
      >
        {body}

        {/* over the line rather than beside it: the text is where the visitor is looking, and
            a hint anywhere else is a hint they read after wondering why nothing was happening */}
        {surface && !surface.active && (
          <span className={styles.veil}>Click or press Enter to activate…</span>
        )}
      </div>
    </div>
  );
};

export default TypingText;
