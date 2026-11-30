import { useEffect } from 'react';
import { useLocation } from 'react-router';

import { useActions, useSelector } from 'store/react';
import Button from 'components/Button';
import AuthPage, { AuthNav } from 'components/AuthPage';

// what the header's menu sends along with the link, and the only thing that signs out on arrival.
// reaching the url used to be the confirmation by itself, so a link anybody posted anywhere
// signed out whoever followed it
interface SignOutState {
  signOut: true;
}

const SignOut = () => {
  const { logOut } = useActions();

  const signedIn = useSelector(({ user }) => Boolean(user.email));

  const { state } = useLocation();
  const asked = (state as SignOutState | null)?.signOut === true;

  useEffect(() => {
    if (asked && signedIn) {
      logOut();
    }
  }, [asked, signedIn, logOut]);

  if (signedIn && !asked) {
    return (
      <AuthPage
        label="Sign out"
        title="Sign out here?"
        intro={'Your level, your letter scores and your settings stay on the account, so signing '
          + 'back in anywhere picks them up again.'}
        nav={<AuthNav to="/">Back to typing</AuthNav>}
      >
        <div className="auth-page__actions">
          <Button onClick={logOut}>Sign out</Button>
        </div>
      </AuthPage>
    );
  }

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
