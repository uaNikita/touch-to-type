import { useEffect } from 'react';
import { Link } from 'react-router';

import { useActions } from 'store/react';
import AuthPage, { AuthNav } from 'components/AuthPage';

// there is nothing to confirm — reaching the route is the confirmation
const SignOut = () => {
  const { logOut } = useActions();

  useEffect(() => {
    logOut();
  }, [logOut]);

  return (
    <AuthPage
      label="Sign out"
      title="Signed out"
      intro={'Your level, your letter scores and your settings are on the account rather '
        + 'than in this browser. Sign back in anywhere and they come with you.'}
      nav={<AuthNav to="/authorization/sign-in">Sign in</AuthNav>}
    >
      <div className="auth-page__actions">
        <Link className="button" to="/">Back to typing</Link>
      </div>

      <p className="auth-page__note">
        You can keep typing without an account — this browser will remember the settings and
        the level, and nothing else.
      </p>
    </AuthPage>
  );
};

export default SignOut;
