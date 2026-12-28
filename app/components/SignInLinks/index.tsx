import { Trans } from 'react-i18next';

import Link from 'components/Link';
import { useReturnState } from 'components/returnTo';

// the way to an account, under whatever a page says it cannot show without one. both links bring
// the visitor back to that page
const SignInLinks = () => {
  const state = useReturnState();

  return (
    <p>
      <Trans
        i18nKey="auth.signInLinks"
        components={{
          signIn: <Link to="/authorization/sign-in" state={state} />,
          signUp: <Link to="/authorization/sign-up" state={state} />,
        }}
      />
    </p>
  );
};

export default SignInLinks;
