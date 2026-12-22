import { enUS } from 'date-fns/locale/en-US';
import { de } from 'date-fns/locale/de';
import { ru } from 'date-fns/locale/ru';

import type { Locale as DateLocale } from 'date-fns';

import type { Locale } from './locale';

// date-fns' own names for the months, by the interface's locale. a module of its own rather than
// a line beside INTL in constants/i18n, so only the pages that print a date load another
// language's month names. english is date-fns' default, written out so it stays that
export const DATE_LOCALES: Record<Locale, DateLocale> = { en: enUS, ru, de };
