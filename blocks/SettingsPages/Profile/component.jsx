import React from 'react';

import createAsyncField from './createAsyncField';

import styles from './profile.module.styl';

const fields = [
  {
    name: 'name',
  },
  {
    name: 'bio',
    type: 'textarea',
    className: styles.bio,
  },
];

const Block = () => (
  <div className={styles.profile}>
    {fields.map(o => createAsyncField(o))}
  </div>
);

export default Block;
