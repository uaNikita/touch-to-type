import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FormProvider } from 'react-hook-form';
import classNames from 'classnames';

import { useActions } from 'ReduxUtils/react';
import { validateEmail, validatePassword } from 'Utils/validation';
import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import setServerErrors from 'Blocks/Form/setServerErrors';
import RenderField from 'Blocks/RenderField/component';
import Button from 'Blocks/Button/component';

const validate = values => ({
  ...validateEmail('email', values.email),
  ...validatePassword('password', values.password),
});

const Block = ({ className }) => {
  const {
    setFetchState: setTokens,
    setData,
    init,
    clearAppData,
    fetchJSON,
  } = useActions();

  const navigate = useNavigate();

  const [accountIsNotActive, setAccountIsNotActive] = useState(false);
  const [submittedVerifyLink, setSubmittedVerifyLink] = useState(false);

  // kept aside rather than in state: the verify link is sent for whatever address was
  // last submitted, and remembering it must not redraw the form
  const email = useRef();

  const methods = useAppForm(validate);

  const {
    handleSubmit,
    setError,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = values => {
    email.current = values.email;

    return fetchJSON('/auth/login', {
      body: values,
    })
      .then(res => {
        if (res.ok) {
          const {
            refreshToken,
            accessToken,
            ...rest
          } = res.data;

          clearAppData();

          setData(rest);

          setTokens({
            refreshToken,
            accessToken,
            anonymousToken: null,
          });

          init();

          navigate('/', { replace: true });
        }
        else {
          if (res.status === 403) {
            setAccountIsNotActive(true);
          }

          if (res.data.errors) {
            setServerErrors(setError, res.data.errors);
          }
        }
      });
  };

  const sendVerifyLink = () => (
    fetchJSON('/auth/verify-email', {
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
    <div className={classNames(className, 'auth')}>
      <h3 className="auth__title">
        Log In
      </h3>

      {content}
    </div>
  );
};

export default Block;
