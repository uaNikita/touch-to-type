import { useState } from 'react';
import { Link } from 'react-router';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'store/react';
import { validateEmail, validatePassword } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import setServerErrors from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';
import Button from 'components/Button';
import { copy, pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.signUp);

// the visitor picks their own password now. the old form asked for an address only, because
// the server generated a password and mailed it in plain text
interface SignUpValues {
  email: string;
  password: string;
}

// nothing is read off a successful signup — a refusal is the only body that matters
interface SignUpResponse {
  errors?: ValidationErrors;
  message?: string;
}

const validate = (values: SignUpValues): ValidationErrors => ({
  ...validateEmail('email', values.email),
  ...validatePassword('password', values.password),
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
    // better-auth requires a name. the form does not ask for one — the address's local part
    // stands in until the visitor sets a real one on /settings/account
    fetchJSON<SignUpResponse>('/api/auth/sign-up/email', {
      body: { ...values, name: values.email.split('@')[0] },
    })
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

            <Field
              className="auth__row"
              name="password"
              component={RenderField}
              type="password"
              label="Password"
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
