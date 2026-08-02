import { useSelector } from 'ReduxUtils/react';
import SignIn from './SignIn/component';
import PersonalMenu from './PersonalMenu/component';

const Block = () => {
  const refreshToken = useSelector(({ fetch }) => fetch.refreshToken);

  return refreshToken
    ? <PersonalMenu />
    : <SignIn />;
};

export default Block;
