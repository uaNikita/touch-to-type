import { useState } from 'react';
import { useLocation } from 'react-router';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'store/react';
import { PASSWORD_MIN_LENGTH, validatePassword } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import setServerErrors from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';
import Button from 'components/Button';
import AuthPage, { AuthNav } from 'components/AuthPage';
import { copy, pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.verify);

// this page used to spend a token for both kinds of verification at once, posting it to
// /auth/verify-token and reading a token pair and a `type` back. better-auth confirms an
// address on its own endpoint and redirects, so only the password reset still needs a page:
// its link lands here with ?token=, and the new password is chosen in the form below.
//
// it is the last step of the flow /authorization/restore-access starts, so it is drawn on the
// same screen — components/AuthPage — even though it sits outside that section's layout
interface ResetValues {
  password: string;
}

interface ResetResponse {
  errors?: ValidationErrors;
  message?: string;
}

const validate = (values: ResetValues): ValidationErrors => ({
  ...validatePassword('password', values.password),
});

const VerifyPage = () => {
  const { fetchJSON } = useActions();

  const { search } = useLocation();
  const token = new URLSearchParams(search.slice(1)).get('token');

  const [done, setDone] = useState(false);

  const methods = useAppForm<ResetValues>(validate);

  const {
    handleSubmit,
    setError,
    formState: { isSubmitting, isValid },
  } = methods;

  const submit = (values: ResetValues) => (
    fetchJSON<ResetResponse>('/api/auth/reset-password', {
      body: { newPassword: values.password, token },
    })
      .then(res => {
        if (res.ok) {
          setDone(true);
        }
        else if (res.data?.errors) {
          setServerErrors(setError, res.data.errors);
        }
        else {
          setError('password', { message: res.data?.message ?? 'This link has expired' });
        }
      })
  );

  const nav = <AuthNav to="/authorization/sign-in">Back to sign in</AuthNav>;

  if (!token) {
    return (
      <AuthPage
        label="Reset password"
        title="This link is incomplete"
        intro={'The part of the address that proves the link is yours did not come through. '
          + 'Copy the whole link out of the email, or ask for a new one.'}
        nav={nav}
      >
        <div className="auth-page__actions">
          <Button to="/authorization/restore-access">Ask for a new link</Button>
        </div>
      </AuthPage>
    );
  }

  if (done) {
    return (
      <AuthPage
        label="Reset password"
        title="That is your password now"
        intro="Sign in with it and you are back where you were."
        nav={nav}
      >
        <div className="auth-page__actions">
          <Button to="/authorization/sign-in">Sign in</Button>
        </div>
      </AuthPage>
    );
  }

  return (
    <AuthPage
      label="Reset password"
      title="Choose a new password"
      intro={'This is the last step. The old one stops working the moment you save this, and '
        + 'the link you followed cannot be used again.'}
      nav={nav}
    >
      <FormProvider {...methods}>
        <form onSubmit={handleSubmit(submit)}>
          <div className="auth-page__field">
            <Field
              name="password"
              component={RenderField}
              type="password"
              label="New password"
            />

            <span className="auth-page__field-note">
              {`${PASSWORD_MIN_LENGTH}+ with a capital and a number`}
            </span>
          </div>

          <Button
            className="auth-page__submit"
            type="submit"
            disabled={!isValid}
            isLoader={isSubmitting}
          >
            Save
          </Button>
        </form>
      </FormProvider>
    </AuthPage>
  );
};

export default VerifyPage;
