import { useState } from 'react';
import { useLocation } from 'react-router';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useFetchActions } from 'store/react';
import { PASSWORD_MIN_LENGTH, validatePassword } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import { showRefusal } from 'components/Form/setServerErrors';
import type { Refusal } from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';
import Button from 'components/Button';
import AuthPage, { AuthNav } from 'components/AuthPage';
import { pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'verify');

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

const validate = (values: ResetValues): ValidationErrors => ({
  ...validatePassword('password', values.password),
});

const VerifyPage = () => {
  const { fetchJSON } = useFetchActions();
  const { t } = useTranslation();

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
    fetchJSON<Refusal>('/api/auth/reset-password', {
      body: { newPassword: values.password, token },
    })
      .then(res => {
        if (res.ok) {
          setDone(true);
        }
        else {
          showRefusal(setError, t, res.data, 'password');
        }
      })
  );

  const nav = <AuthNav to="/authorization/sign-in">{t('auth.backToSignIn')}</AuthNav>;

  if (!token) {
    return (
      <AuthPage
        label={t('auth.reset.label')}
        title={t('auth.reset.incomplete.title')}
        intro={t('auth.reset.incomplete.intro')}
        nav={nav}
      >
        <div className="auth-page__actions">
          <Button to="/authorization/restore-access">{t('auth.reset.askNew')}</Button>
        </div>
      </AuthPage>
    );
  }

  if (done) {
    return (
      <AuthPage
        label={t('auth.reset.label')}
        title={t('auth.reset.done.title')}
        intro={t('auth.reset.done.intro')}
        nav={nav}
      >
        <div className="auth-page__actions">
          <Button to="/authorization/sign-in">{t('auth.reset.signIn')}</Button>
        </div>
      </AuthPage>
    );
  }

  return (
    <AuthPage
      label={t('auth.reset.label')}
      title={t('auth.reset.title')}
      intro={t('auth.reset.intro')}
      nav={nav}
    >
      <FormProvider {...methods}>
        <form onSubmit={handleSubmit(submit)}>
          <div className="auth-page__field">
            <Field
              name="password"
              component={RenderField}
              type="password"
              label={t('form.newPassword')}
            />

            <span className="auth-page__field-note">
              {t('form.passwordNote', { count: PASSWORD_MIN_LENGTH })}
            </span>
          </div>

          <Button
            className="auth-page__submit"
            type="submit"
            disabled={!isValid}
            isLoader={isSubmitting}
          >
            {t('auth.reset.save')}
          </Button>
        </form>
      </FormProvider>
    </AuthPage>
  );
};

export default VerifyPage;
