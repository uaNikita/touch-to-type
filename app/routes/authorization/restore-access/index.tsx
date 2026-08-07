import { useState } from 'react';
import { Link } from 'react-router';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'store/react';
import { validateEmail } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import RenderField from 'components/RenderField';
import Button from 'components/Button';
import { copy, pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.restoreAccess);

interface RestoreAccessValues {
  email: string;
}

const validate = (values: RestoreAccessValues): ValidationErrors => ({
  ...validateEmail('email', values.email),
});

const RestoreAccess = () => {
  const { fetchJSON } = useActions();

  const [submitted, setSubmitted] = useState(false);

  const methods = useAppForm<RestoreAccessValues>(validate);

  const {
    handleSubmit,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = (values: RestoreAccessValues) => (
    // redirectTo is where better-auth sends the visitor after the emailed link is spent —
    // /verify is the form that asks for the new password. the old route generated one on the
    // server and mailed it instead
    fetchJSON<unknown>('/api/auth/request-password-reset', {
      body: { ...values, redirectTo: '/verify' },
    })
      .then(res => {
        if (res.ok) {
          setSubmitted(true);
        }
      })
  );

  return (
    <FormProvider {...methods}>
      <form className="auth auth__form" onSubmit={handleSubmit(submit)}>
        <h3 className="auth__title">
          Password reset
        </h3>

        {submitted
          ? (
            <p>
              You’ve got mail,
              <br />
              Please check ou your email with new password.
            </p>
          )
          : (
            <>
              <Field
                className="auth__row"
                name="email"
                component={RenderField}
                type="email"
                label="Email"
              />

              <Button type="submit" disabled={!isValid} isLoader={isSubmitting}>
                Restore access
              </Button>

              <p className="auth__hint">
                <Link className="auth__link2" to="/authorization/sign-in">
                  Log in now
                </Link>
              </p>
            </>
          )}
      </form>
    </FormProvider>
  );
};

export default RestoreAccess;
