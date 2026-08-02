import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'ReduxUtils/react';
import { validateEmail } from 'Utils/validation';
import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import RenderField from 'Blocks/RenderField/component';
import Button from 'Blocks/Button/component';

const validate = values => ({
  ...validateEmail('email', values.email),
});

const RestoreAccess = () => {
  const { fetchJSON } = useActions();

  const [submitted, setSubmitted] = useState(false);

  const methods = useAppForm(validate);

  const {
    handleSubmit,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = values => (
    fetchJSON('/auth/restore-access', {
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
