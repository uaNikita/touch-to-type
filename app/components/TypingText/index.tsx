import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import classNames from 'classnames';

import { useSelector } from 'store/react';
import ContextualSettings from 'components/ContextualSettings';
import LineSettings from 'components/LineSettings';
import TypingSurface from 'components/TypingSurface';

import type { ReactNode } from 'react';
import type { LineSettings as Line } from 'constants/defaultState';

import styles from './typing-text.module.scss';

interface TypingTextProps {
  // the text split at the caret
  typed: string;
  rest: string;
  // Race draws it only while the race is on: before the gun the text is on
  // screen and nobody is typing it
  caret?: boolean;
  // the gear beside the line. the settings page's own preview goes without: the settings it opens
  // are the ones that page is already showing
  settings?: boolean;
  // what a keystroke means in this mode. without one the line is a drawing of a line, as on
  // the settings page's preview
  onType?: (character: string) => void;
  // a race is on screen for a while before it is typed into: the countdown has to finish first
  enabled?: boolean;
  // something to read on the veil, see TypingSurface
  veilNote?: ReactNode;
  // what to show when there is nothing to type: a loader, or a sentence saying why
  children?: ReactNode;
}

// the box of the character the line is waiting on, in the line's own coordinates: the
// caret's layer is laid over it
interface CaretBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const whitespaceMarks: Record<Line['whitespaceMark'], string> = {
  bar: '_',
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

// splitting on a capture group keeps the separators, so ordinary text stays in whole strings and
// only whitespace becomes an element: a 200-character passage is a handful of nodes.
//
// the <wbr> is load-bearing: the space itself is replaced by a mark, so without it the line has no
// break opportunity at all and a practice text runs off the side of its column.
//
// not an html string for dangerouslySetInnerHTML: a module's class names are build-time hashes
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

// the typing line, and the one place it is drawn: all three modes render through this, or a setting
// would quietly do nothing in one of them.
//
// the caret is laid over the character the line is waiting for rather than sitting between two of
// them, so one setting can choose between a hairline, a filled block, a box and an underline: all
// four are that character's box painted differently
const TypingText = ({
  typed, rest, caret = true, settings = true, onType, enabled = true, veilNote, children,
}: TypingTextProps) => {
  const { t } = useTranslation();

  const { line, missed } = useSelector(({ user, main }) => ({
    line: user.line,
    // a line nobody types on has nothing to miss: the settings page's preview may be opened
    // straight off a run that was left on one
    missed: main.missed && !!onType,
  }));

  const {
    font, size, weight, whitespace, whitespaceMark, caretMovement,
  } = line;

  // always in the markup and only ever hidden, so switching it off does not reflow the line
  const mark = whitespaceMarks[whitespaceMark];
  const smooth = caretMovement === 'smooth';

  // the character under the caret, and what follows it
  const current = rest.slice(0, 1);
  const ahead = rest.slice(1);

  const hostRef = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<CaretBox | null>(null);

  // the caret is a layer of its own rather than the character painted (the stylesheet says why), so
  // the character it sits on is measured. a layout effect, because it has to land before the
  // browser paints: a frame late, the caret would stand on the letter just typed.
  //
  // measuring on every keystroke is what keeps it right through a line wrap, a resize and the web
  // font arriving. a server render has no caret at all: there is nothing to measure, and the line
  // takes no keystroke before it hydrates anyway
  useLayoutEffect(() => {
    const element = hostRef.current;
    const parent = element?.offsetParent;

    if (!element || !parent) {
      setBox(null);

      return undefined;
    }

    // rects rather than offsetLeft and friends, which round to whole pixels: half a pixel is the
    // difference between the hairline touching the letter and standing in the gap before it
    const measure = () => {
      const own = element.getBoundingClientRect();
      const origin = parent.getBoundingClientRect();

      setBox({
        left: own.left - origin.left - parent.clientLeft,
        top: own.top - origin.top - parent.clientTop,
        width: own.width,
        height: own.height,
      });
    };

    measure();

    window.addEventListener('resize', measure);

    // the first measurement can be of the fallback face
    document.fonts?.ready.then(measure).catch(() => {});

    return () => window.removeEventListener('resize', measure);
  }, [caret, typed, rest, font, size, weight, mark]);

  const shape = caretShapes[line.caret];

  const caretNode = () => {
    // nothing left to type: the caret has no character to be, so it is a
    // bare mark after the last one
    if (!current) {
      return <span className={styles.caretEnd} />;
    }

    const onBlock = !!box && line.caret === 'block';

    // the block's colour only once the block is there to stand on: before it, a letter in the
    // page's own colour would be no letter at all. the key makes each keystroke's letter a span
    // of its own, so the smooth mode's turn of colour starts again on every one
    return (
      <span
        key={typed.length}
        ref={hostRef}
        className={classNames(styles.current, {
          [styles.onBlock]: onBlock,
          [styles.onBlockSlides]: onBlock && smooth,
        })}
      >
        {nodes(current, mark)}
      </span>
    );
  };

  // first in the line, ahead of every character: `.caret` says why the place matters
  const layer = (caret && current && box)
    ? (
      <span
        aria-hidden
        className={classNames(styles.caret, shape, {
          [styles.caretSlides]: smooth,
          [styles.caretMissed]: missed,
        })}
        style={{
          transform: `translate(${box.left}px, ${box.top}px)`,
          width: box.width,
          height: box.height,
        }}
      />
    )
    : null;

  const body = (typed || rest)
    ? (
      <>
        {layer}

        <span className={styles.typed}>{nodes(typed, mark)}</span>

        {caret ? caretNode() : nodes(current, mark)}

        <span>{nodes(ahead, mark)}</span>
      </>
    )
    : children;

  return (
    // on the column rather than on the line, since the line is a component and both are custom
    // properties: they cascade either way
    <div className={styles.wrap} data-tour="line" data-line-font={font} data-line-size={size}>
      {settings && (
        <ContextualSettings title={t('surface.lineSettings')} typingChrome>
          <LineSettings />
        </ContextualSettings>
      )}

      <TypingSurface
        onType={onType}
        enabled={enabled}
        veilNote={veilNote}
        label={t('surface.line')}
        className={classNames(styles.root, {
          [styles.marks]: whitespace,
          [styles.bold]: weight === 600,
        })}
      >
        {body}
      </TypingSurface>
    </div>
  );
};

export default TypingText;
