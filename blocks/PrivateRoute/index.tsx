import type { ReactNode } from 'react';

import { useSelector } from 'store/react';
import { Redirect } from 'blocks/serverResponse';

// v5 needed this to be a Route so it could own a path; v7 routes carry an element,
// so it is an ordinary wrapper now and the path stays with the Route that uses it
const PrivateRoute = ({ children }: { children: ReactNode }) => {
  const email = useSelector(({ user }) => user.email);

  return email
    ? children
    : <Redirect to="/authorization/sign-in" />;
};

export default PrivateRoute;
