import { Routes, Route } from 'react-router-dom';
import _ from 'lodash';

import { useSelector } from 'store/react';
import { Redirect } from 'blocks/serverResponse';
import Loader from 'blocks/Loader';
import View from './View';
import Edit from './Edit';

import styles from './text.module.scss';

interface TextProps {
  textId: string;
}

const Block = ({ textId }: TextProps) => {
  const { loaded, text } = useSelector(({ text: { entities } }) => ({
    // null until the texts arrive, which has to be told apart from a text that is
    // simply not there — the first shows a loader, the second a 404
    loaded: Boolean(entities),

    text: _.find(entities, { id: parseInt(textId, 10) }),
  }));

  let content = <Loader className={styles.loader} size="30" />;

  if (loaded) {
    if (text) {
      content = (
        <Routes>
          <Route index element={<View {...text} />} />
          <Route path="edit" element={<Edit {...text} />} />
          <Route path="*" element={<Redirect to="/404" />} />
        </Routes>
      );
    }
    else {
      content = <Redirect to="/404" />;
    }
  }

  return content;
};

export default Block;
