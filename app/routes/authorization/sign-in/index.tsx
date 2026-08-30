import { useRef, useState } from 'react';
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
import { copy, pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.signIn);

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

const Block = () => {
  const { setFetchState, getData, fetchJSON } = useActions();

  const { init, clearAppData } = useAppActions();

  const navigate = useNavigate();

  const [accountIsNotActive, setAccountIsNotActive] = useState(false);
  const [submittedVerifyLink, setSubmittedVerifyLink] = useState(false);

  // kept aside rather than in state: the verify link is sent for whatever address was
  // last submitted, and remembering it must not redraw the form
  const email = useRef<string>(undefined);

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
    email.current = values.email;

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

          if (res.data?.errors) {
            setServerErrors(setError, res.data.errors);
          }
        }
      });
  };

  const sendVerifyLink = () => (
    fetchJSON('/api/auth/send-verification-email', {
      body: {
        email: email.current,
      },
    })
      .then(() => setSubmittedVerifyLink(true))
  );

  // submit only writes the ref, and handleSubmit just wraps it into an event handler.
  // the compiler rule cannot see that, and assumes the ref is read while rendering
  // eslint-disable-next-line react-hooks/refs
  const onSubmit = handleSubmit(submit);

  let content = (
    <FormProvider {...methods}>
      <form className="auth__form" onSubmit={onSubmit}>
        <Field className="auth__row" name="email" component={RenderField} type="email" label="Email" />

        <Field className="auth__row" name="password" component={RenderField} type="password" label="Password" />

        <p className="auth__fp-wrap">
          <Link
            to="/authorization/restore-access"
            className="auth__fp"
          >
            Restore access?
          </Link>
        </p>

        <Button type="submit" disabled={!isValid} isLoader={isSubmitting}>
          Log In
        </Button>

        <p className="auth__hint">
          Not yet registered?
          {' '}
          <Link to="/authorization/sign-up" className="auth__link1">
            Registration
          </Link>
        </p>
      </form>
    </FormProvider>
  );

  if (submittedVerifyLink) {
    content = (
      <p>
        You’ve got mail,
        <br />
        Please click the link in the email we just sent you so we can verify your account.
      </p>
    );
  }
  else if (accountIsNotActive) {
    content = (
      <>
        <p>
          Your account email is not verified,
          <br />
          Please click the link bellow and we will send you a link to verify email.
        </p>
        <button type="button" className="button" onClick={sendVerifyLink}>
          Send verify link
        </button>
      </>
    );
  }

  return (
    <div className="auth">
      <h3 className="auth__title">
        Log In
      </h3>

      {content}
    </div>
  );
};

export default Block;
