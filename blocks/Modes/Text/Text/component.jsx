import { Routes, Route } from 'react-router-dom';

import { Redirect } from 'Blocks/serverResponse';
import Loader from 'Blocks/Loader/component';
import View from './View/container';
import Edit from './Edit/container';

import styles from './text.module.scss';

const Block = props => {
  const {
    entities,
    text,
  } = props;

  let content = <Loader className={styles.loader} size="30" />;

  if (entities) {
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
