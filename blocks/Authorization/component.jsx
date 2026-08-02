import { Routes, Route } from 'react-router-dom';

import { Redirect } from 'Blocks/serverResponse';
import Logo from 'Blocks/Logo/component';
import SignOut from './SignOut/component';
import RestoreAccess from './RestoreAccess/component';
import SignIn from './SignIn/component';
import SignUp from './SignUp/component';

import styles from './authorization.module.scss';
import './auth.scss';

const Block = () => (
  <>
    <div className={styles.header}>
      <Logo />
    </div>

    <Routes>
      <Route index element={<Redirect to="/authorization/sign-in" />} />
      <Route path="sign-in" element={<SignIn />} />
      <Route path="sign-up" element={<SignUp />} />
      <Route path="sign-out" element={<SignOut />} />
      <Route path="restore-access" element={<RestoreAccess />} />
      <Route path="*" element={<Redirect to="/404" />} />
    </Routes>
  </>
);

export default Block;
