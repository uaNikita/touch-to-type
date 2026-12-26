import { Fragment, useMemo, useSyncExternalStore } from 'react';
import { format, isToday } from 'date-fns';
import { useTranslation } from 'react-i18next';

import Link from 'components/Link';
import { useLocale } from 'components/useLocale';
import { guideHref } from 'constants/guide';
import { DATE_LOCALES } from 'utils/dates';
import {
  CALENDAR_LEVELS,
  CALENDAR_STEPS,
  CALENDAR_WEEKS,
  calendarColumns,
  calendarTotals,
  calendarWeeks,
} from '../rows';

import type { Locale } from 'utils/locale';
import type { CalendarColumn, CalendarDay, CalendarLevel, PracticeSlot } from '../rows';

import styles from './calendar.module.scss';

// a day is the visitor's own, and only the browser knows where their midnight is — so the server
// draws the grid empty and the browser fills it in. the same grid either way, which keeps the
// page below it from jumping when it does
const subscribe = () => () => {};
const useInBrowser = () => useSyncExternalStore(subscribe, () => true, () => false);

// a blank label keeps its line, so the empty grid is as tall as the drawn one
const BLANK = '\u00a0';

const DAY_FORMATS: Record<Locale, string> = {
  en: 'EEE, MMM d',
  ru: 'EEEEEE, d MMMM',
  de: 'EEEEEE, d. MMMM',
};

const useDuration = () => {
  const { t } = useTranslation();

  return (ms: number) => {
    const minutes = Math.round(ms / 60000);

    if (minutes < 1) {
      return t('statistic.calendar.underMinute');
    }

    if (minutes < 60) {
      return t('statistic.calendar.minutes', { minutes });
    }

    return minutes % 60
      ? t('statistic.calendar.hours', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
      : t('statistic.calendar.wholeHours', { hours: minutes / 60 });
  };
};

const Legend = () => {
  const { t } = useTranslation();
  const [under, over] = CALENDAR_STEPS;

  const labels: Record<CalendarLevel, string> = {
    0: t('statistic.calendar.legend.none'),
    1: t('statistic.calendar.legend.under', { minutes: under }),
    2: t('statistic.calendar.legend.between', { from: under, to: over }),
    3: t('statistic.calendar.legend.over', { minutes: over }),
  };

  return (
    <ul className={styles.legend}>
      {CALENDAR_LEVELS.map(level => (
        <li key={level}>
          <span className={styles.day} data-level={level} />
          {labels[level]}
        </li>
      ))}
    </ul>
  );
};

// no streak, and nothing that counts the days in a row: a day missed is not a debt. what it
// says is how many days there were and how long, which is what spaced practice is made of
const Calendar = ({ slots }: { slots: PracticeSlot[] }) => {
  const { t } = useTranslation();
  const locale = useLocale();
  const dateLocale = DATE_LOCALES[locale];
  const inBrowser = useInBrowser();
  const duration = useDuration();

  const weeks = useMemo(
    () => calendarWeeks(slots, new Date(), dateLocale.options?.weekStartsOn ?? 1),
    [slots, dateLocale],
  );

  // the server's today can be another day than the visitor's, and split the months elsewhere, so
  // the empty grid is the plain weeks: those are the same boxes on both sides
  const columns: CalendarColumn[] = inBrowser
    ? calendarColumns(weeks)
    : weeks.map(days => ({ days }));
  const totals = calendarTotals(weeks);

  const label = (date: Date | undefined, pattern: string) => (
    inBrowser && date ? format(date, pattern, { locale: dateLocale }) : BLANK
  );

  const titleOf = ({ date, ms }: CalendarDay) => {
    const day = format(date, DAY_FORMATS[locale], { locale: dateLocale });

    return ms
      ? t('statistic.calendar.day', { date: day, time: duration(ms) })
      : t('statistic.calendar.dayEmpty', { date: day });
  };

  const summary = totals.days
    ? t('statistic.calendar.summary', {
      count: totals.days,
      weeks: CALENDAR_WEEKS,
      time: duration(totals.ms),
    })
    : t('statistic.calendar.empty', { weeks: CALENDAR_WEEKS });

  return (
    <section className={styles.calendar}>
      <h3 className={styles.title}>{t('statistic.calendar.title')}</h3>

      <div className={styles.body}>
        {/* hidden from a screen reader, which gets the sentence beside it: 84 days read out one
            by one say less than the two numbers do */}
        {/* a column at a time, the grid flowing down: the weekday names, then the weeks,
            each month under its name and a cell apart from the next */}
        <div className={styles.grid} aria-hidden="true">
          <span />
          {weeks[0].map(({ date }) => (
            <span key={date.getDay()} className={styles.label}>
              {label(date, 'EEEEEE')}
            </span>
          ))}

          {columns.map(({ month, days }, column) => (
            <Fragment key={column}>
              <span className={styles.label}>
                {label(month, 'LLL')}
              </span>
              {days.map((day, weekday) => (day
                ? (
                  <span
                    key={weekday}
                    className={styles.day}
                    data-level={inBrowser ? day.level : 0}
                    data-today={(inBrowser && isToday(day.date)) || undefined}
                    title={inBrowser ? titleOf(day) : undefined}
                  />
                )
                : <span key={weekday} />))}
            </Fragment>
          ))}
        </div>

        <div className={styles.side}>
          <p className={styles.summary}>{inBrowser ? summary : BLANK}</p>
          <Legend />
          <Link to={guideHref('sessions')}>{t('statistic.calendar.why')}</Link>
        </div>
      </div>
    </section>
  );
};

export default Calendar;
