import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'store/react';
import { validatePassword } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import setServerErrors from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';
import Button from 'components/Button';
import Logo from 'components/Logo';
import { copy, pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.verify);

import styles from './verify-page.module.scss';

// this page used to spend a token for both kinds of verification at once, posting it to
// /auth/verify-token and reading a token pair and a `type` back. better-auth confirms an
// address on its own endpoint and redirects, so only the password reset still needs a page:
// its link lands here with ?token=, and the new password is chosen in the form below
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

  let content;

  if (!token) {
    content = (
      <p key="text" className={styles.text}>
        This link is incomplete.
        <br />
        <Link className="button" to="/authorization/restore-access">
          Ask for a new one
        </Link>
      </p>
    );
  }
  else if (done) {
    content = (
      <p key="text" className={styles.text}>
        Thank you,
        <br />
        you can use your new password from now.
        <br />
        <Link className="button" to="/authorization/sign-in">
          Log in
        </Link>
      </p>
    );
  }
  else {
    content = (
      <FormProvider {...methods}>
        <form className="auth__form" onSubmit={handleSubmit(submit)}>
          <Field
            className="auth__row"
            name="password"
            component={RenderField}
            type="password"
            label="New password"
          />

          <Button type="submit" disabled={!isValid} isLoader={isSubmitting}>
            Save
          </Button>
        </form>
      </FormProvider>
    );
  }

  return (
    <>
      <div className={styles.header}>
        <Logo />
      </div>

      {/* this page has no layout of its own, so the landmark and the heading are here. all
          three states below are the same page — choosing a new password — whether the link is
          good, spent or already used */}
      <main>
        <h1 className={styles.title}>Choose a new password</h1>

        {content}
      </main>
    </>
  );
};

export default VerifyPage;
