import AsyncField from './AsyncField';

import styles from './profile.module.scss';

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

const Profile = () => (
  <div className={styles.profile}>
    {fields.map(field => <AsyncField key={field.name} {...field} />)}
  </div>
);

export default Profile;
