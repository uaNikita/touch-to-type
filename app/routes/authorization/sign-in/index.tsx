import { useState } from 'react';
import type { ReactNode } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { useReturnTo } from 'components/returnTo';
import { useLocale, useLocaleNavigate } from 'components/useLocale';
import { localePath } from 'utils/locale';
import { useActions, useAppActions } from 'store/react';
import { validateEmail, validateField } from 'utils/validation';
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
import { getSessionUserFromRequest } from '../../../../server/controllers/api/authenticate.mts';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, 'signIn');

// how a visitor arriving from the link in a confirmation email got here. the click that
// confirms also signs them in; a second click on the same link does not, and a link past its
// hour or cut short comes back with better-auth's error code instead
//
// google sends a visitor back here too, and only when it did not sign them in: 'unlinked' is an
// address that has a password here and was never confirmed, 'google' is everything else, a changed
// mind at the consent screen included
type Arrival = 'signed-in' | 'confirmed' | 'expired' | 'broken' | 'unlinked' | 'google';

const arrivalOf = async (request: Request): Promise<{ arrival?: Arrival; email?: string }> => {
  const query = new URL(request.url).searchParams;
  const error = query.get('error');

  if (!query.has('confirmed')) {
    return error ? { arrival: error === 'account_not_linked' ? 'unlinked' : 'google' } : {};
  }

  if (error) {
    return { arrival: error === 'TOKEN_EXPIRED' ? 'expired' : 'broken' };
  }

  const user = await getSessionUserFromRequest(request);

  return user ? { arrival: 'signed-in', email: user.email } : { arrival: 'confirmed' };
};

// whether there is a second way in. it is a deployment fact rather than state, so it comes
// down with the page — react-router strips this out of the client build along with the server
// modules it reached for. the session is only asked about on the way in from the email
export const loader = async ({ request }: Route.LoaderArgs) => ({
  google: googleEnabled,
  ...await arrivalOf(request),
});

// the form lives here rather than in components/, like sign-up and restore-access beside it.
// it was a component for as long as the header rendered it in a drop-down as well; the header
// links here now, so this page is the only place it is drawn
interface SignInValues {
  email: string;
  password: string;
}

// better-auth answers with the account and sets the session cookie itself; there is no pair
// to carry back. a refusal carries a code — EMAIL_NOT_VERIFIED is the one this form handles
interface SignInResponse extends Refusal {
  user?: { id: string };
}

const validate = (values: SignInValues): ValidationErrors => ({
  ...validateEmail('email', values.email),
  // only that it is there: whether it is right is the server's to say, and a password set under
  // an older rule has to still be typeable here
  ...validateField('password', values.password),
});

const SignIn = ({ loaderData: { google, arrival, email: arrivedAs } }: Route.ComponentProps) => {
  const { setFetchState, fetchJSON } = useActions();

  const {
    init, carryOver, clearAppData, getData,
  } = useAppActions();

  const navigate = useLocaleNavigate();
  const returnTo = useReturnTo();
  const locale = useLocale();
  const { t } = useTranslation();

  const [accountIsNotActive, setAccountIsNotActive] = useState(false);
  const [submittedVerifyLink, setSubmittedVerifyLink] = useState(false);
  const [sendingVerifyLink, setSendingVerifyLink] = useState(false);
  // a refusal that belongs to neither field — a password that did not match the address.
  // better-auth words it, and it is shown over the submit rather than under one of the two
  // fields, since which of them was wrong is exactly what it will not say
  const [refusal, setRefusal] = useState<string>();

  // the address last submitted: the verify link is sent for it, and the two states below
  // read it back on the screen
  const [email, setEmail] = useState<string>();

  const methods = useAppForm<SignInValues>(validate);

  const {
    handleSubmit,
    setError,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = (values: SignInValues) => {
    setEmail(values.email);

    setRefusal(undefined);

    return fetchJSON<SignInResponse>('/api/auth/sign-in/email', {
      body: values,
    })
      .then(async res => {
        if (res.ok) {
          // what this browser kept goes to the account before anything is wiped, so the account
          // that comes back below already holds it
          await carryOver();

          // clearAppData wipes the anonymous visitor's local state, and the account's own
          // comes back from the server — which is a request now rather than part of the
          // sign-in response, since better-auth answers with the account and nothing else
          clearAppData();

          setFetchState({ anonymousToken: null });

          await getData();

          init();

          navigate(returnTo, { replace: true });
        }
        else {
          // 403 EMAIL_NOT_VERIFIED is what the old 403 on an inactive account was
          if (res.data?.code === 'EMAIL_NOT_VERIFIED') {
            setAccountIsNotActive(true);
          }
          else if (res.data?.errors) {
            setServerErrors(setError, res.data.errors);
          }
          else {
            setRefusal(refusalOf(t, res.data));
          }
        }
      });
  };

  const sendVerifyLink = () => {
    setSendingVerifyLink(true);
    setRefusal(undefined);

    // fetchJSON only speaks up when the request never arrived. a refusal — the rate limit, most
    // likely — comes back as an answer, and "check your inbox" over it was a promise of a mail
    // that was never sent
    return fetchJSON<Refusal>('/api/auth/send-verification-email', {
      body: {
        email,
        callbackURL: localePath(locale, confirmationLanding),
      },
    })
      .then(res => {
        if (res.ok) {
          setSubmittedVerifyLink(true);
        }
        else {
          setRefusal(refusalOf(t, res.data));
        }
      })
      .finally(() => setSendingVerifyLink(false));
  };

  const onSubmit = handleSubmit(submit);

  let title = t('auth.signIn.title');
  let intro = t('auth.signIn.intro');

  // what the page says over the form when a link or google brought the visitor here
  if (arrival && arrival !== 'signed-in') {
    title = t(`auth.signIn.${arrival}.title`);
    intro = t(`auth.signIn.${arrival}.intro`);
  }

  let nav: ReactNode = (
    <AuthNav note={t('auth.signIn.newHere')} to="/authorization/sign-up">
      {t('auth.signIn.createAccount')}
    </AuthNav>
  );

  let content = (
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

          <Link
            className="auth-page__field-link"
            to="/authorization/restore-access"
            state={{ returnTo }}
          >
            {t('auth.signIn.forgot')}
          </Link>
        </div>

        {refusal && <p className="auth-page__alert">{refusal}</p>}

        <Button
          className="auth-page__submit"
          type="submit"
          disabled={!isValid}
          isLoader={isSubmitting}
        >
          {t('auth.signIn.submit')}
        </Button>

        {google && <GoogleButton />}
      </form>
    </FormProvider>
  );

  // the click that confirmed the address signed the visitor in too, and the document request
  // that brought them here hydrated the store with the account — so there is nothing to submit
  // and the only thing left to offer is the way into a lesson
  if (arrival === 'signed-in') {
    title = t('auth.signIn.signedIn.title');
    intro = t('auth.signIn.signedIn.intro');

    // signed in, so there is no counterpart to offer: neither form is a way on from here
    nav = undefined;

    content = (
      <>
        <div className="auth-page__sent">
          <span className="auth-page__kicker">{t('auth.account')}</span>

          <span className="auth-page__sent-value">{arrivedAs}</span>
        </div>

        <hr className="auth-page__hr" />

        <div className="auth-page__actions">
          <Button to="/">{t('auth.signIn.startLesson')}</Button>
        </div>
      </>
    );
  }
  else if (submittedVerifyLink) {
    title = t('auth.inbox.title');
    intro = t('auth.inbox.intro');

    content = (
      <div className="auth-page__sent">
        <span className="auth-page__kicker">{t('auth.sentTo')}</span>

        <span className="auth-page__sent-value">{email}</span>
      </div>
    );
  }
  else if (accountIsNotActive) {
    title = t('auth.signIn.unconfirmed.title');
    intro = t('auth.signIn.unconfirmed.intro');

    content = (
      <>
        <div className="auth-page__sent">
          <span className="auth-page__kicker">{t('auth.account')}</span>

          <span className="auth-page__sent-value">{email}</span>
        </div>

        <hr className="auth-page__hr" />

        {refusal && <p className="auth-page__alert">{refusal}</p>}

        <div className="auth-page__actions">
          <Button onClick={sendVerifyLink} isLoader={sendingVerifyLink}>
            {t('auth.signIn.sendAgain')}
          </Button>
        </div>
      </>
    );
  }

  return (
    <AuthPage
      label={t('auth.signIn.label')}
      title={title}
      intro={intro}
      nav={nav}
    >
      {content}
    </AuthPage>
  );
};

export default SignIn;
