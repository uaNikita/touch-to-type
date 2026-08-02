import { Link } from 'react-router-dom';
import classNames from 'classnames';
import _ from 'lodash';

import Loader from 'Blocks/Loader/component';
import PureString from 'Blocks/PureString';

import styles from './texts.module.scss';

// what match.url resolved to when this was reached through a v5 Route
const url = '/text/list';

const Block = props => {
  const {
    texts,
    selectedId,
    start,
  } = props;

  let addTextLink;
  let textEls = <Loader className={styles.loader} size="30" />;

  if (texts) {
    textEls = texts.map(({ id, content }) => {
      let className = styles.text;

      if (_.isNumber(selectedId)) {
        className = classNames(className, {
          [styles.text_selected]: id === selectedId,
        });
      }

      return (
        <Link key={id} to={`${url}/${id}`} className={className}>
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
        <Link to={`${url}/add`}>Add new text</Link>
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
                onClick={start}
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
