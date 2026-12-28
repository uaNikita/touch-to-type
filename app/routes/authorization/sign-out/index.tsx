import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';

import { useFetchActions, useSelector } from 'store/react';
import Button from 'components/Button';
import AuthPage, { AuthNav } from 'components/AuthPage';

// what the header's menu sends along with the link, and the only thing that signs out on arrival.
// reaching the url used to be the confirmation by itself, so a link anybody posted anywhere
// signed out whoever followed it
interface SignOutState {
  signOut: true;
}

const SignOut = () => {
  const { logOut } = useFetchActions();
  const { t } = useTranslation();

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
        label={t('auth.signOut.label')}
        title={t('auth.signOut.ask.title')}
        intro={t('auth.signOut.ask.intro')}
        nav={<AuthNav to="/">{t('auth.signOut.backToTyping')}</AuthNav>}
      >
        <div className="auth-page__actions">
          <Button onClick={logOut}>{t('auth.signOut.submit')}</Button>
        </div>
      </AuthPage>
    );
  }

  return (
    <AuthPage
      label={t('auth.signOut.label')}
      title={t('auth.signOut.done.title')}
      intro={t('auth.signOut.done.intro')}
      nav={<AuthNav to="/authorization/sign-in">{t('auth.signOut.signIn')}</AuthNav>}
    >
      <div className="auth-page__actions">
        <Button to="/">{t('auth.signOut.backToTyping')}</Button>
      </div>

      <p className="auth-page__note">{t('auth.signOut.note')}</p>
    </AuthPage>
  );
};

export default SignOut;
