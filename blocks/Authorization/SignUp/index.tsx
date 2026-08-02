import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'store/react';
import { validateEmail } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'blocks/Form/Field';
import useAppForm from 'blocks/Form/useAppForm';
import setServerErrors from 'blocks/Form/setServerErrors';
import RenderField from 'blocks/RenderField';
import Button from 'blocks/Button';

interface SignUpValues {
  email: string;
}

// nothing is read off a successful signup — a refusal is the only body that matters
interface SignUpResponse {
  errors?: ValidationErrors;
}

const validate = (values: SignUpValues): ValidationErrors => ({
  ...validateEmail('email', values.email),
});

const SignUp = () => {
  const { fetchJSON } = useActions();

  const [submitted, setSubmitted] = useState(false);

  const methods = useAppForm<SignUpValues>(validate);

  const {
    handleSubmit,
    setError,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = (values: SignUpValues) => (
    fetchJSON<SignUpResponse>(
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
