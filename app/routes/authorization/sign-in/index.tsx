import { useState } from 'react';
import type { ReactNode } from 'react';
import { FormProvider } from 'react-hook-form';

import Link from 'components/Link';
import { useLocale, useLocaleNavigate } from 'components/useLocale';
import { localePath } from 'utils/locale';
import { useActions, useAppActions } from 'store/react';
import { validateEmail, validateField } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import setServerErrors from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';
import Button from 'components/Button';
import AuthPage, { AuthNav, confirmationLanding } from 'components/AuthPage';
import GoogleButton from 'components/AuthPage/GoogleButton';
import { copy, pageMeta } from 'constants/meta';

import { googleEnabled } from '../../../../server/auth.mts';
import { getSessionUserFromRequest } from '../../../../server/controllers/api/authenticate.mts';

import type { Route } from './+types/index';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.signIn);

// how a visitor arriving from the link in a confirmation email got here. the click that
// confirms also signs them in; a second click on the same link does not, and a link past its
// hour or cut short comes back with better-auth's error code instead
type Arrival = 'signed-in' | 'confirmed' | 'expired' | 'broken';

const arrivalOf = async (request: Request): Promise<{ arrival?: Arrival; email?: string }> => {
  const query = new URL(request.url).searchParams;

  if (!query.has('confirmed')) {
    return {};
  }

  const error = query.get('error');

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

// what the page says over the form when the visitor came from the email, rather than to sign in
const arrivalCopy: Record<Exclude<Arrival, 'signed-in'>, { title: string; intro: string }> = {
  confirmed: {
    title: 'Your address is confirmed',
    intro: 'Sign in with it and the password you chose, and you go straight into a lesson.',
  },
  expired: {
    title: 'That link has expired',
    intro: 'A confirmation link works for an hour. Sign in below, and if the address still '
      + 'needs confirming you can have a new link sent straight away.',
  },
  broken: {
    title: 'That link did not work',
    intro: 'Part of it may have gone missing on the way. Sign in below, and if the address '
      + 'still needs confirming you can have a new link sent straight away.',
  },
};

// the form lives here rather than in components/, like sign-up and restore-access beside it.
// it was a component for as long as the header rendered it in a drop-down as well; the header
// links here now, so this page is the only place it is drawn
interface SignInValues {
  email: string;
  password: string;
}

// better-auth answers with the account and sets the session cookie itself; there is no pair
// to carry back. a refusal carries a code — EMAIL_NOT_VERIFIED is the one this form handles
interface SignInResponse {
  user?: { id: string };
  code?: string;
  message?: string;
  errors?: ValidationErrors;
}

const validate = (values: SignInValues): ValidationErrors => ({
  ...validateEmail('email', values.email),
  // only that it is there: whether it is right is the server's to say, and a password set under
  // an older rule has to still be typeable here
  ...validateField('password', values.password),
});

const SignIn = ({ loaderData: { google, arrival, email: arrivedAs } }: Route.ComponentProps) => {
  const { setFetchState, fetchJSON } = useActions();

  const { init, clearAppData, getData } = useAppActions();

  const navigate = useLocaleNavigate();
  const locale = useLocale();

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
          // clearAppData wipes the anonymous visitor's local state, and the account's own
          // comes back from the server — which is a request now rather than part of the
          // sign-in response, since better-auth answers with the account and nothing else
          clearAppData();

          setFetchState({ anonymousToken: null });

          await getData();

          init();

          navigate('/', { replace: true });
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
            setRefusal(res.data?.message ?? 'That address and password do not go together.');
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
    return fetchJSON('/api/auth/send-verification-email', {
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
          setRefusal(res.data?.message ?? 'That did not go through. Try again in a moment.');
        }
      })
      .finally(() => setSendingVerifyLink(false));
  };

  const onSubmit = handleSubmit(submit);

  let title = 'Welcome back';
  let intro = 'Your level, your letter scores and everything you have set about the keyboard '
    + 'pick up exactly where you left them.';

  if (arrival && arrival !== 'signed-in') {
    ({ title, intro } = arrivalCopy[arrival]);
  }

  let nav: ReactNode = (
    <AuthNav note="New here?" to="/authorization/sign-up">
      Create an account
    </AuthNav>
  );

  let content = (
    <FormProvider {...methods}>
      <form onSubmit={onSubmit}>
        <Field
          name="email"
          component={RenderField}
          type="email"
          label="Email"
          placeholder="you@example.com"
        />

        <div className="auth-page__field">
          <Field name="password" component={RenderField} type="password" label="Password" />

          <Link className="auth-page__field-link" to="/authorization/restore-access">
            Forgot password?
          </Link>
        </div>

        {refusal && <p className="auth-page__alert">{refusal}</p>}

        <Button
          className="auth-page__submit"
          type="submit"
          disabled={!isValid}
          isLoader={isSubmitting}
        >
          Sign in
        </Button>

        {google && <GoogleButton />}
      </form>
    </FormProvider>
  );

  // the click that confirmed the address signed the visitor in too, and the document request
  // that brought them here hydrated the store with the account — so there is nothing to submit
  // and the only thing left to offer is the way into a lesson
  if (arrival === 'signed-in') {
    title = 'You’re in';
    intro = 'The address is confirmed, and you are signed in. From here on your level and '
      + 'settings are kept with the account, and every lesson and passage you finish shows '
      + 'up in Stats.';

    // signed in, so there is no counterpart to offer: neither form is a way on from here
    nav = undefined;

    content = (
      <>
        <div className="auth-page__sent">
          <span className="auth-page__kicker">Account</span>

          <span className="auth-page__sent-value">{arrivedAs}</span>
        </div>

        <hr className="auth-page__hr" />

        <div className="auth-page__actions">
          <Button to="/">Start a lesson</Button>
        </div>
      </>
    );
  }
  else if (submittedVerifyLink) {
    title = 'Check your inbox';
    intro = 'Follow the link in the email: it confirms the address and signs you in. If it '
      + 'does not arrive in a few minutes, look in spam.';

    content = (
      <div className="auth-page__sent">
        <span className="auth-page__kicker">Sent to</span>

        <span className="auth-page__sent-value">{email}</span>
      </div>
    );
  }
  else if (accountIsNotActive) {
    title = 'Confirm your email first';
    intro = 'The account is there — it just needs the address confirmed before it will let '
      + 'you in. We can send that link again.';

    content = (
      <>
        <div className="auth-page__sent">
          <span className="auth-page__kicker">Account</span>

          <span className="auth-page__sent-value">{email}</span>
        </div>

        <hr className="auth-page__hr" />

        {refusal && <p className="auth-page__alert">{refusal}</p>}

        <div className="auth-page__actions">
          <Button onClick={sendVerifyLink} isLoader={sendingVerifyLink}>
            Send the link again
          </Button>
        </div>
      </>
    );
  }

  return (
    <AuthPage
      label="Sign in"
      title={title}
      intro={intro}
      nav={nav}
    >
      {content}
    </AuthPage>
  );
};

export default SignIn;
