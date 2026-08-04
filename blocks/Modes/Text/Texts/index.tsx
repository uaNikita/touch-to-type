import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import classNames from 'classnames';
import _ from 'lodash';

import { copy, pageMeta } from 'constants/meta';
import { useActions, useSelector } from 'store/react';
import Loader from 'blocks/Loader';
import PureString from 'blocks/PureString';

import type { Route } from './+types/index';

import styles from './texts.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.text);

const Block = () => {
  const { texts, selectedId } = useSelector(({ text: { entities, selectedId: selected } }) => ({
    texts: entities && entities.map(({ id, typed, last }) => ({
      id,
      content: typed + last,
    })),

    selectedId: selected,
  }));

  const { processSetUserSettings } = useActions();

  const navigate = useNavigate();

  // starting a text means typing it, which happens on the mode's own page
  const handleStart = () => {
    processSetUserSettings({ mode: 'text' });

    navigate('/text');
  };

  let addTextLink: ReactNode;
  let textEls: ReactNode = <Loader className={styles.loader} size="30" />;

  if (texts) {
    textEls = texts.map(({ id, content }) => {
      let className = styles.text;

      if (_.isNumber(selectedId)) {
        className = classNames(className, {
          [styles.text_selected]: id === selectedId,
        });
      }

      return (
        <Link key={id} to={`/text/${id}`} className={className}>
          <PureString
            string={content}
            tag="p"
            html
          />
        </Link>
      );
    });

    if (texts.length < 10) {
      addTextLink = (
        <Link to="/text/add">Add new text</Link>
      );
    }
    else {
      addTextLink = <p>Your can have maximum 10 texts</p>;
    }
  }

  return (
    <>
      <div className={styles.actions}>
        <p>
          {_.isNumber(selectedId) && (
            <>
              <button
                type="button"
                className={`button ${styles.button}`}
                onClick={handleStart}
              >
                Start
              </button>
              typing last selected text
            </>
          )}

        </p>

        {addTextLink}
      </div>

      {textEls}
    </>
  );
};

export default Block;
