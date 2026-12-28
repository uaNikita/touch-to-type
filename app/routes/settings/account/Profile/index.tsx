import AsyncField from './AsyncField';
import AvatarPicker from './AvatarPicker';
import type { AsyncFieldProps } from './AsyncField';

import styles from './profile.module.scss';

const fields: AsyncFieldProps[] = [
  {
    name: 'name',
  },
  {
    name: 'bio',
    type: 'textarea',
    className: styles.bio,
  },
];

const Profile = () => (
  <div className={styles.profile}>
    <AvatarPicker />
    {fields.map(field => <AsyncField key={field.name} {...field} />)}
  </div>
);

export default Profile;
