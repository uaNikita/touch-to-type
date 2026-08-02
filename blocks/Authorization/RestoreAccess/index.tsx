import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'store/react';
import { validateEmail } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'blocks/Form/Field';
import useAppForm from 'blocks/Form/useAppForm';
import RenderField from 'blocks/RenderField';
import Button from 'blocks/Button';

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
    fetchJSON<unknown>('/auth/restore-access', {
      body: values,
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
