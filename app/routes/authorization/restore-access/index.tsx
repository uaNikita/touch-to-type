import { useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useFetchActions } from 'store/react';
import { useLocale } from 'components/useLocale';
import { localePath } from 'utils/locale';
import { validateEmail } from 'utils/validation';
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

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'restoreAccess');

interface RestoreAccessValues {
  email: string;
}

const validate = (values: RestoreAccessValues): ValidationErrors => ({
  ...validateEmail('email', values.email),
});

const RestoreAccess = () => {
  const { fetchJSON } = useFetchActions();
  const locale = useLocale();
  const { t } = useTranslation();

  const [submitted, setSubmitted] = useState(false);

  // the address the link went to, read back on the screen that replaces the form
  const [email, setEmail] = useState<string>();

  const methods = useAppForm<RestoreAccessValues>(validate);

  const {
    handleSubmit,
    setError,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const send = (values: RestoreAccessValues) => {
    setEmail(values.email);

    // redirectTo is where better-auth sends the visitor after the emailed link is spent —
    // /verify is the form that asks for the new password. the old route generated one on the
    // server and mailed it instead
    return fetchJSON<Refusal>('/api/auth/request-password-reset', {
      body: { ...values, redirectTo: localePath(locale, '/verify') },
    })
      .then(res => {
        setSubmitted(res.ok);

        // back to the form for a refusal, since that is where the address can be fixed — and
        // "send it again" lands here too
        if (!res.ok) {
          showRefusal(setError, t, res.data, 'email');
        }
      });
  };

  const onSubmit = handleSubmit(send);

  const nav = <AuthNav to="/authorization/sign-in">{t('auth.backToSignIn')}</AuthNav>;

  if (submitted) {
    return (
      <AuthPage
        label={t('auth.restore.label')}
        title={t('auth.inbox.title')}
        intro={t('auth.restore.sentIntro')}
        nav={nav}
      >
        <div className="auth-page__sent">
          <span className="auth-page__kicker">{t('auth.sentTo')}</span>

          <span className="auth-page__sent-value">{email}</span>
        </div>

        <hr className="auth-page__hr" />

        <div className="auth-page__actions">
          {/* the same request over again, for a link that never turned up. going back to
              the form is the other way out, and it is the one that takes a typo with it */}
          <Button onClick={onSubmit} isLoader={isSubmitting}>
            {t('auth.restore.sendAgain')}
          </Button>

          <button type="button" className="link" onClick={() => setSubmitted(false)}>
            {t('auth.restore.another')}
          </button>
        </div>
      </AuthPage>
    );
  }

  return (
    <AuthPage
      label={t('auth.restore.label')}
      title={t('auth.restore.title')}
      intro={t('auth.restore.intro')}
      nav={nav}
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

          <Button
            className="auth-page__submit"
            type="submit"
            disabled={!isValid}
            isLoader={isSubmitting}
          >
            {t('auth.restore.submit')}
          </Button>
        </form>
      </FormProvider>
    </AuthPage>
  );
};

export default RestoreAccess;
