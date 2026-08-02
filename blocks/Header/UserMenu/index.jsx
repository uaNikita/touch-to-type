import { useSelector } from 'ReduxUtils/react';
import SignIn from './SignIn';
import PersonalMenu from './PersonalMenu';

const Block = () => {
  const refreshToken = useSelector(({ fetch }) => fetch.refreshToken);

  return refreshToken
    ? <PersonalMenu />
    : <SignIn />;
};

export default Block;
