import { useEffect, useRef } from 'react';
import _ from 'lodash';
import classNames from 'classnames';
import PerfectScrollbar from 'perfect-scrollbar';

import { copy, pageMeta } from 'constants/meta';
import { useActions, useSelector } from 'store/react';
import Loader from 'blocks/Loader';
import PureString from 'blocks/PureString';
import useTypingLoop from '../../useTypingLoop';
import Actions from '../../Actions';
import Keypad from '../../Keypad';

import type { Route } from './+types/index';

import styles from './text-area.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.text);

// how far above the bottom of the view the cursor is kept
const cursorMargin = 80;

const TextArea = () => {
  const { text, hiddenChars } = useSelector(({ text: { entities, selectedId }, user }) => ({
    text: entities && _.isNumber(selectedId)
      ? _.find(entities, { id: selectedId })
      : undefined,

    hiddenChars: user.hiddenChars,
  }));

  const { typeTextMode, updateTextCharToType } = useActions();

  useTypingLoop(typeTextMode);

  const cursor = useRef<HTMLSpanElement>(null);
  const content = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const scrollbar = new PerfectScrollbar(content.current!);

    return () => scrollbar.destroy();
  }, []);

  // a keystroke replaces the text entity, so this follows the cursor down the page
  useEffect(() => {
    if (!text) {
      return;
    }

    updateTextCharToType();

    if (text.last) {
      content.current!.scrollTop = cursor.current!.offsetTop - content.current!.offsetTop
        - cursorMargin;
    }
  }, [text, updateTextCharToType]);

  const className = classNames('hidden-characters', {
    'hidden-characters_show': hiddenChars,
  });

  return (
    <>
      <Actions />
      <div className={classNames(className, styles.textarea)}>
        <p className={styles.content} ref={content}>
          {text
            ? (
              <>
                <PureString
                  className={styles.typed}
                  string={text.typed}
                  hiddenChars
                />

                <span className="cursor" ref={cursor} />

                <PureString
                  string={text.last}
                  hiddenChars
                />
              </>
            )
            : <Loader size="30" />}
        </p>
      </div>
      <Keypad />
    </>
  );
};

export default TextArea;
