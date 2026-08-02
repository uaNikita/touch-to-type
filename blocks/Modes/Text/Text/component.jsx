import { Routes, Route } from 'react-router-dom';
import _ from 'lodash';

import { useSelector } from 'ReduxUtils/react';
import { Redirect } from 'Blocks/serverResponse';
import Loader from 'Blocks/Loader/component';
import View from './View/component';
import Edit from './Edit/component';

import styles from './text.module.scss';

const Block = ({ textId }) => {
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
