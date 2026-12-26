import type { ReactNode } from 'react';

import Link from '../Link';
import { useReturnTo } from '../returnTo';
import Logo from 'components/Logo';

import './auth-page.scss';

interface AuthPageProps {
  // the kicker over the heading: which of the five screens this is
  label: string;
  title: ReactNode;
  intro: ReactNode;
  // anything else the left column carries under the paragraph — only sign-up has one
  aside?: ReactNode;
  // the right-hand side of the top row, which is the way out of whichever screen you are on
  nav?: ReactNode;
  children: ReactNode;
}

interface AuthNavProps {
  note?: string;
  to: string;
  children: ReactNode;
}

// the counterpart link, and the note in front of it where the link alone would not say what
// it is for. it lives beside the shell rather than in it because which screen is the way out
// of this one is the page's own business. where signing in leads back to goes along, so a visitor
// who crosses from one form to the other still ends up on the page they came from
export const AuthNav = ({ note, to, children }: AuthNavProps) => {
  const returnTo = useReturnTo();

  return (
    <>
      {note && <span className="auth-page__nav-note">{note}</span>}

      <Link className="auth-page__nav-link" to={to} state={{ returnTo }}>{children}</Link>
    </>
  );
};

// where the link in a confirmation email lands, so the two forms that ask for one cannot
// disagree. better-auth adds `error=<code>` to it when the link was stale or broken, and the
// sign-in page reads that back along with whether the click signed the visitor in
export const confirmationLanding = '/authorization/sign-in?confirmed';

// the five pages outside the header — the four under /authorization and /verify — are one
// screen with a different form in it: a welcome on the left, a hairline, and the form on the
// right. the <main> is here rather than in the section's layout because /verify has no layout
// of its own, and because the top row's link differs per page
const AuthPage = ({
  label, title, intro, aside, nav, children,
}: AuthPageProps) => (
  <>
    <div className="auth-page__nav">
      <Logo />

      <span className="auth-page__spacer" />

      {nav}
    </div>

    <main>
      <div className="auth-page__body">
        <div className="auth-page__lead">
          <span className="auth-page__kicker">{label}</span>

          <h1 className="auth-page__title">{title}</h1>

          <p className="auth-page__intro">{intro}</p>

          {aside}
        </div>

        <span className="auth-page__rule" />

        <div className="auth-page__form">
          {children}
        </div>
      </div>
    </main>
  </>
);

export default AuthPage;
