import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { FormProvider } from 'react-hook-form';

import { useActions, useAppActions } from 'store/react';
import { validateEmail, validatePassword } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import setServerErrors from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';
import Button from 'components/Button';
import AuthPage, { AuthNav } from 'components/AuthPage';
import GoogleButton from 'components/AuthPage/GoogleButton';
import { copy, pageMeta } from 'constants/meta';

import { googleEnabled } from '../../../../server/auth.mts';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.signIn);

// whether there is a second way in. it is a deployment fact rather than state, so it comes
// down with the page — react-router strips this out of the client build along with the server
// module it reached for
export const loader = () => ({ google: googleEnabled });

// the form lives here rather than in components/, like sign-up and restore-access beside it.
// it was a component for as long as the header rendered it in a drop-down as well; the header
// links here now, so this page is the only place it is drawn
interface SignInValues {
  email: string;
  password: string;
}

// better-auth answers with the account and sets the session cookie itself; there is no pair
// to carry back. a refusal carries a code — EMAIL_NOT_VERIFIED is the one this form handles
interface SignInResponse {
  user?: { id: string };
  code?: string;
  message?: string;
  errors?: ValidationErrors;
}

const validate = (values: SignInValues): ValidationErrors => ({
  ...validateEmail('email', values.email),
  ...validatePassword('password', values.password),
});

const Block = ({ loaderData: { google } }: Route.ComponentProps) => {
  const { setFetchState, fetchJSON } = useActions();

  const { init, clearAppData, getData } = useAppActions();

  const navigate = useNavigate();

  const [accountIsNotActive, setAccountIsNotActive] = useState(false);
  const [submittedVerifyLink, setSubmittedVerifyLink] = useState(false);
  const [sendingVerifyLink, setSendingVerifyLink] = useState(false);
  // a refusal that belongs to neither field — a password that did not match the address.
  // better-auth words it, and it is shown over the submit rather than under one of the two
  // fields, since which of them was wrong is exactly what it will not say
  const [refusal, setRefusal] = useState<string>();

  // the address last submitted: the verify link is sent for it, and the two states below
  // read it back on the screen
  const [email, setEmail] = useState<string>();

  const methods = useAppForm<SignInValues>(validate);

  const {
    handleSubmit,
    setError,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = (values: SignInValues) => {
    setEmail(values.email);

    setRefusal(undefined);

    return fetchJSON<SignInResponse>('/api/auth/sign-in/email', {
      body: values,
    })
      .then(async res => {
        if (res.ok) {
          // clearAppData wipes the anonymous visitor's local state, and the account's own
          // comes back from the server — which is a request now rather than part of the
          // sign-in response, since better-auth answers with the account and nothing else
          clearAppData();

          setFetchState({ anonymousToken: null });

          await getData();

          init();

          navigate('/', { replace: true });
        }
        else {
          // 403 EMAIL_NOT_VERIFIED is what the old 403 on an inactive account was
          if (res.data?.code === 'EMAIL_NOT_VERIFIED') {
            setAccountIsNotActive(true);
          }
          else if (res.data?.errors) {
            setServerErrors(setError, res.data.errors);
          }
          else {
            setRefusal(res.data?.message ?? 'That address and password do not go together.');
          }
        }
      });
  };

  const sendVerifyLink = () => {
    setSendingVerifyLink(true);

    // fetchJSON has already put any refusal on screen; giving the button back is all that is
    // left to do, since the page stays where it is either way
    return fetchJSON('/api/auth/send-verification-email', {
      body: {
        email,
      },
    })
      .then(() => setSubmittedVerifyLink(true))
      .finally(() => setSendingVerifyLink(false));
  };

  const onSubmit = handleSubmit(submit);

  let title = 'Welcome back';
  let intro = 'Your level, your letter scores and everything you have set about the keyboard '
    + 'pick up exactly where you left them.';

  let content = (
    <FormProvider {...methods}>
      <form onSubmit={onSubmit}>
        <Field
          name="email"
          component={RenderField}
          type="email"
          label="Email"
          placeholder="you@example.com"
        />

        <div className="auth-page__field">
          <Field name="password" component={RenderField} type="password" label="Password" />

          <Link className="auth-page__field-link" to="/authorization/restore-access">
            Forgot password?
          </Link>
        </div>

        {refusal && <p className="auth-page__alert">{refusal}</p>}

        <Button
          className="auth-page__submit"
          type="submit"
          disabled={!isValid}
          isLoader={isSubmitting}
        >
          Sign in
        </Button>

        {google && <GoogleButton />}
      </form>
    </FormProvider>
  );

  if (submittedVerifyLink) {
    title = 'Check your inbox';
    intro = 'Follow the link in the email and the account is yours to sign in to. If it does '
      + 'not arrive in a few minutes, look in spam.';

    content = (
      <div className="auth-page__sent">
        <span className="auth-page__kicker">Sent to</span>

        <span className="auth-page__sent-value">{email}</span>
      </div>
    );
  }
  else if (accountIsNotActive) {
    title = 'Confirm your email first';
    intro = 'The account is there — it just needs the address confirmed before it will let '
      + 'you in. We can send that link again.';

    content = (
      <>
        <div className="auth-page__sent">
          <span className="auth-page__kicker">Account</span>

          <span className="auth-page__sent-value">{email}</span>
        </div>

        <hr className="auth-page__hr" />

        <div className="auth-page__actions">
          <Button onClick={sendVerifyLink} isLoader={sendingVerifyLink}>
            Send the link again
          </Button>
        </div>
      </>
    );
  }

  return (
    <AuthPage
      label="Sign in"
      title={title}
      intro={intro}
      nav={(
        <AuthNav note="New here?" to="/authorization/sign-up">
          Create an account
        </AuthNav>
      )}
    >
      {content}
    </AuthPage>
  );
};

export default Block;
