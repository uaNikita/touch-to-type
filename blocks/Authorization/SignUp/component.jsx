import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'ReduxUtils/react';
import { validateEmail } from 'Utils/validation';
import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import setServerErrors from 'Blocks/Form/setServerErrors';
import RenderField from 'Blocks/RenderField/component';
import Button from 'Blocks/Button/component';

const validate = values => ({
  ...validateEmail('email', values.email),
});

const SignUp = () => {
  const { fetchJSON } = useActions();

  const [submitted, setSubmitted] = useState(false);

  const methods = useAppForm(validate);

  const {
    handleSubmit,
    setError,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = values => (
    fetchJSON(
      '/auth/signup',
      { body: values },
      { withoutAuthorization: true },
    )
      .then(res => {
        if (res.ok) {
          setSubmitted(true);
        }
        else if (res.data.errors) {
          setServerErrors(setError, res.data.errors);
        }
      })
  );

  return (
    <div className="auth">
      <h3 className="auth__title">
        Registration
      </h3>

      {submitted ? (
        <p>
          You’ve got mail, <br />
          Please click the link in the email we just sent you so we can verify your account.
        </p>
      ) : (
        <FormProvider {...methods}>
          <form className="auth__form" onSubmit={handleSubmit(submit)}>
            <Field
              className="auth__row"
              name="email"
              component={RenderField}
              type="email"
              label="Email"
            />

            <Button type="submit" disabled={!isValid} isLoader={isSubmitting}>
              Sign up
            </Button>

            <p className="auth__hint">
              Already registered?
              {' '}
              <Link className="auth__link1" to="/authorization/sign-in">
                Log in now
              </Link>
            </p>
          </form>
        </FormProvider>
      )}
    </div>
  );
};

export default SignUp;
