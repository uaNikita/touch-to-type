import { useEffect } from 'react';
import { Link } from 'react-router-dom';

import { useActions } from 'ReduxUtils/react';

// there is nothing to confirm — reaching the route is the confirmation
const SignOut = () => {
  const { logOut } = useActions();

  useEffect(() => {
    logOut();
  }, [logOut]);

  return (
    <div className="auth">
      <p>SignOut</p>
      <Link to="/">Continue</Link>
    </div>
  );
};

export default SignOut;
