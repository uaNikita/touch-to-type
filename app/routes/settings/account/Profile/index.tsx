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
    {fields.map(field => <AsyncField key={field.name} {...field} />)}
    <AvatarPicker />
  </div>
);

export default Profile;
