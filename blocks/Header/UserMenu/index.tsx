import { useSelector } from 'store/react';
import SignIn from './SignIn';
import PersonalMenu from './PersonalMenu';

const Block = () => {
  // the session is an httpOnly cookie now, so there is no token here to look for — being
  // signed in is having been hydrated with an account
  const id = useSelector(({ user }) => user.id);

  return id
    ? <PersonalMenu />
    : <SignIn />;
};

export default Block;
