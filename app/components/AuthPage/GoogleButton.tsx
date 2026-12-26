import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useActions } from 'store/react';
import Button from 'components/Button';
import { useReturnTo } from 'components/returnTo';
import { useLocale } from 'components/useLocale';
import { localePath } from 'utils/locale';

// the other way into the same account, under the form rather than over it: an address and a
// password is what this app is, and google is the shortcut for people who would rather not
// keep another one.
//
// it is drawn only when the server says the provider exists — see `googleEnabled` in
// server/auth.mts, which the two forms read through their own loaders.

// better-auth answers a url to send the browser to rather than a session: the exchange happens
// at google and comes back as a fresh document request, which is why nothing is done to the
// store here. hydrateStore picks the session up on the way in and clears the anonymous cookies
// with it, exactly as the email form does for itself
interface SocialResponse {
  url?: string;
}

// google's mark in one colour at four weights rather than the four-colour G. this design has
// one accent and the button is chrome around a word, so a second brand's palette in the middle
// of it would be the loudest thing on the page — and a flat monochrome G is unreadable
const Mark = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
    <path fill="currentColor" opacity="0.9" d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.2z" />
    <path fill="currentColor" opacity="0.65" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" />
    <path fill="currentColor" opacity="0.45" d="M6.4 14a6 6 0 0 1 0-3.8V7.6H3.1a10 10 0 0 0 0 8.9z" />
    <path fill="currentColor" opacity="0.8" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.8-2.8A10 10 0 0 0 3.1 7.6l3.3 2.6C7.2 7.6 9.4 5.9 12 5.9z" />
  </svg>
);

const GoogleButton = () => {
  const { fetchJSON } = useActions();
  const locale = useLocale();
  const returnTo = useReturnTo();
  const { t } = useTranslation();

  // the press and the browser leaving are two different moments, and there is a round trip in
  // between. without this the button sits there looking unpressed for the whole of it
  const [leaving, setLeaving] = useState(false);

  const go = () => {
    setLeaving(true);

    return fetchJSON<SocialResponse>('/api/auth/sign-in/social', {
      body: {
        provider: 'google',
        callbackURL: localePath(locale, returnTo),
        // where google sends somebody who changed their mind at the consent screen. without
        // it they land on better-auth's own error page, which is not a page of this app
        errorCallbackURL: localePath(locale, '/authorization/sign-in'),
      },
    })
      .then(res => {
        if (res.data?.url) {
          window.location.assign(res.data.url);
        }
        else {
          setLeaving(false);
        }
      })
      // fetchJSON has already put the message on screen; what is left is to give the button
      // back, since the browser is staying where it is after all
      .catch(() => setLeaving(false));
  };

  return (
    <>
      <div className="auth-page__or"><span>{t('auth.or')}</span></div>

      <Button className="auth-page__google" onClick={go} isLoader={leaving}>
        <span className="auth-page__google-label">
          <Mark />

          {t('auth.google')}
        </span>
      </Button>
    </>
  );
};

export default GoogleButton;
