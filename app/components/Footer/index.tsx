import { Fragment } from 'react';
import { Link as RouterLink, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';

import {
  LOCALES, LOCALE_NAMES, OFFERED, barePath, localeOf, localePath,
} from 'utils/locale';

import Link from '../Link';
import Email from '../Email';

import styles from './footer.module.scss';

// the same page in the other language — and with more than two, in every other one. the name is
// written in that language and marked as such, for somebody who can only read that one, and the
// link is react-router's own: ours would keep the visitor in the locale they are leaving. each
// brings its own dot, since a locale not offered yet draws nothing at all. it reloads the
// document rather than navigating inside it, so the server builds the page over again in the
// new language — including the layout a visitor who has not chosen one is handed
const LocaleSwitch = () => {
  const { pathname, search, hash } = useLocation();
  const current = localeOf(pathname);

  return LOCALES.filter(locale => locale !== current && OFFERED.includes(locale)).map(locale => (
    <Fragment key={locale}>
      <span>·</span>

      <RouterLink
        className={styles.link}
        to={localePath(locale, barePath(pathname)) + search + hash}
        lang={locale}
        hrefLang={locale}
        reloadDocument
      >
        {LOCALE_NAMES[locale]}
      </RouterLink>
    </Fragment>
  ));
};

// six things separated by dots, centred, with no rule above them. it had a hairline and a
// left-to-right row before this, and before that three centred lines led by the copyright —
// a footer that announced itself before it offered anything.
//
// the dots are spans rather than a `gap` with pseudo-elements because they are content: read
// aloud, "email · year · how to learn · help · privacy · русский" is the list it looks like
const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className={styles.footer}>
      <Email className={styles.link} />

      <span>·</span>

      <span>© 2016–{new Date().getFullYear()}</span>

      <span>·</span>

      <Link className={styles.link} to="/guide">{t('footer.guide')}</Link>

      <span>·</span>

      <Link className={styles.link} to="/help">{t('footer.help')}</Link>

      <span>·</span>

      {/* the footer is where somebody goes looking for this one, and the only place it is
          linked from — a link to it in the header would be the loudest thing about it */}
      <Link className={styles.link} to="/privacy">{t('footer.privacy')}</Link>

      <LocaleSwitch />
    </footer>
  );
};

export default Footer;
