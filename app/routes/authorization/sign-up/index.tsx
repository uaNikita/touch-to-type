import { useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useFetchActions } from 'store/react';
import { useLocale } from 'components/useLocale';
import { localePath } from 'utils/locale';
import { PASSWORD_MIN_LENGTH, validateEmail, validatePassword } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import setServerErrors, { refusalOf } from 'components/Form/setServerErrors';
import type { Refusal } from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';
import Button from 'components/Button';
import AuthPage, { AuthNav, confirmationLanding } from 'components/AuthPage';
import GoogleButton from 'components/AuthPage/GoogleButton';
import { pageMeta } from 'constants/meta';

import { googleEnabled } from '../../../../server/auth.mts';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'signUp');

// see the same loader on sign-in: the button is drawn only where the provider exists
export const loader = () => ({ google: googleEnabled });

// the visitor picks their own password now. the old form asked for an address only, because
// the server generated a password and mailed it in plain text
interface SignUpValues {
  email: string;
  password: string;
}

const validate = (values: SignUpValues): ValidationErrors => ({
  ...validateEmail('email', values.email),
  ...validatePassword('password', values.password),
});

// what the account is for, in the order somebody meets it. each of the three is a mode that
// exists — a line here that the app cannot back up is the first thing to make the rest of
// the page look like advertising
const points = ['lessons', 'practice', 'races'] as const;

const SignUp = ({ loaderData: { google } }: Route.ComponentProps) => {
  const { fetchJSON } = useFetchActions();
  const locale = useLocale();
  const { t } = useTranslation();

  const [submitted, setSubmitted] = useState(false);
  const [refusal, setRefusal] = useState<string>();

  // the address the confirmation went to, read back on the screen that replaces the form
  const [email, setEmail] = useState<string>();

  const methods = useAppForm<SignUpValues>(validate);

  const {
    handleSubmit,
    setError,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = (values: SignUpValues) => {
    setEmail(values.email);

    setRefusal(undefined);

    // better-auth requires a name. the form does not ask for one — the address's local part
    // stands in until the visitor sets a real one on /settings/account
    // nothing is read off a successful signup — a refusal is the only body that matters
    return fetchJSON<Refusal>('/api/auth/sign-up/email', {
      body: { ...values, name: values.email.split('@')[0], callbackURL: localePath(locale, confirmationLanding) },
    })
      .then(res => {
        if (res.ok) {
          setSubmitted(true);
        }
        else if (res.data?.errors) {
          setServerErrors(setError, res.data.errors);
        }
        else {
          setRefusal(refusalOf(t, res.data));
        }
      });
  };

  const onSubmit = handleSubmit(submit);

  if (submitted) {
    return (
      <AuthPage
        label={t('auth.signUp.label')}
        title={t('auth.inbox.title')}
        intro={t('auth.inbox.intro')}
        nav={<AuthNav to="/authorization/sign-in">{t('auth.backToSignIn')}</AuthNav>}
      >
        <div className="auth-page__sent">
          <span className="auth-page__kicker">{t('auth.sentTo')}</span>

          <span className="auth-page__sent-value">{email}</span>
        </div>
      </AuthPage>
    );
  }

  return (
    <AuthPage
      label={t('auth.signUp.label')}
      title={t('auth.signUp.title')}
      intro={t('auth.signUp.intro')}
      aside={(
        <div className="auth-page__points">
          {points.map(point => (
            <span key={point} className="auth-page__point">
              {t(`auth.signUp.points.${point}`)}
            </span>
          ))}
        </div>
      )}
      nav={(
        <AuthNav note={t('auth.signUp.haveAccount')} to="/authorization/sign-in">
          {t('auth.signUp.signIn')}
        </AuthNav>
      )}
    >
      <FormProvider {...methods}>
        <form onSubmit={onSubmit}>
          <Field
            name="email"
            component={RenderField}
            type="email"
            label={t('form.email')}
            placeholder={t('form.emailPlaceholder')}
          />

          <div className="auth-page__field">
            <Field
              name="password"
              component={RenderField}
              type="password"
              label={t('form.password')}
            />

            {/* the rule, where somebody meets it rather than after they have tripped over
                it. the three parts are validatePassword's own — see utils/validation */}
            <span className="auth-page__field-note">
              {t('form.passwordNote', { count: PASSWORD_MIN_LENGTH })}
            </span>
          </div>

          {refusal && <p className="auth-page__alert">{refusal}</p>}

          <Button
            className="auth-page__submit"
            type="submit"
            disabled={!isValid}
            isLoader={isSubmitting}
          >
            {t('auth.signUp.submit')}
          </Button>

          {google && <GoogleButton />}
        </form>
      </FormProvider>
    </AuthPage>
  );
};

export default SignUp;
