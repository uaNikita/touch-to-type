import { useEffect } from 'react';

import { useActions } from 'store/react';
import Button from 'components/Button';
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
        <Button to="/">Back to typing</Button>
      </div>

      <p className="auth-page__note">
        You can keep typing without an account — this browser will remember the settings and
        the level, and nothing else.
      </p>
    </AuthPage>
  );
};

export default SignOut;
