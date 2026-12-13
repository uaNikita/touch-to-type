import { format } from 'date-fns';
import { Trans, useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { useLocale } from 'components/useLocale';
import { pageMeta } from 'constants/meta';
import Animal from 'components/Animal';
import { DATE_LOCALES } from 'utils/dates';

import { getSessionUserFromRequest } from '../../../../server/controllers/api/authenticate.mts';
import { getLaps } from '../../../../server/queries/race.mts';

import type { Route } from './+types/index';

import styles from './laps.module.scss';

// its own, where it used to inherit the race section's: the page sits outside that layout now,
// and "your races" is a different thing from the mode they were run in
export const meta = (args: Route.MetaArgs) => pageMeta(args, 'laps');

// how many races back the page goes. it is a page about how you have been doing lately rather
// than an archive, and there is no paging behind it yet
const LAPS = 30;

// your own races, most recent first. this tab was placeholder markup with a hardcoded list of
// "available races" — a menu of rooms to join, from when a race was something you picked off a
// list rather than something the server matches you into. what it is for now is the one thing a
// race leaves behind, and the only reason a result is written down at all.
//
// null means there is no account, on the same terms as /statistic: a result belongs to whoever
// raced it, and an anonymous racer's is on the screen at the flag and nowhere else
export const loader = async ({ request }: Route.LoaderArgs) => {
  const authUser = await getSessionUserFromRequest(request);

  if (!authUser) {
    return null;
  }

  return { laps: await getLaps(authUser.id, LAPS) };
};

// mm:ss — a lap is read down a column beside the others, so the tenths the result screen shows
// would be three digits nobody is comparing
const clock = (ms: number) => {
  const seconds = Math.round(ms / 1000);

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const SignInRequired = () => {
  const { t } = useTranslation();

  return (
    <>
      <p>{t('race.laps.signIn')}</p>
      <p>
        <Trans
          i18nKey="race.laps.signInLinks"
          components={{
            signIn: <Link to="/authorization/sign-in" />,
            signUp: <Link to="/authorization/sign-up" />,
          }}
        />
      </p>
    </>
  );
};

const Empty = () => {
  const { t } = useTranslation();

  return (
    <>
      <p>{t('race.laps.empty')}</p>
      <p><Trans i18nKey="race.laps.lineUp" components={{ race: <Link to="/race" /> }} /></p>
    </>
  );
};

const Laps = ({ loaderData }: Route.ComponentProps) => {
  const { t } = useTranslation();
  const locale = useLocale();

  // the page's name, over whichever of the three things below it has to draw. it is the same
  // heading in all three because they are the same page: your races, or the reason there are
  // none to show yet
  const title = <h1 className={styles.title}>{t('race.laps.title')}</h1>;

  if (!loaderData) {
    return <>{title}<SignInRequired /></>;
  }

  const { laps } = loaderData;

  if (!laps.length) {
    return <>{title}<Empty /></>;
  }

  return (
    <>
      {title}

      <ol className={styles.laps}>
        {laps.map(({
          raceId, animal, place, fieldSize, timeMs, progress, finishedAt, text,
        }) => (
          <li key={raceId} className={styles.lap}>
            <span className={styles.place}>
              {t('race.place', { count: place, ordinal: true })}
              <span className={styles.field}>{t('race.laps.of', { size: fieldSize })}</span>
            </span>

            {/* the animal is on the row because it differs from race to race — it is drawn at
                random from whatever that race had free — so "which one was I" is a real
                question. the drawing rather than the word: it is the thing that was on the lane */}
            <Animal name={animal} className={styles.animal} />

            <span className={styles.when}>
              {format(new Date(finishedAt), 'd MMM, HH:mm', { locale: DATE_LOCALES[locale] })}
            </span>

            <span className={styles.time}>
              {timeMs === null
                ? `${Math.round(progress * 100)}%`
                : clock(timeMs)}
            </span>

            {/* what was being typed. a retired text leaves the row without one, and the row is
                still a race that happened */}
            {text && <span className={styles.text}>{text}</span>}
          </li>
        ))}
      </ol>
    </>
  );
};

export default Laps;
