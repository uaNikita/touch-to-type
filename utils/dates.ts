import { enUS } from 'date-fns/locale/en-US';
import { de } from 'date-fns/locale/de';
import { ru } from 'date-fns/locale/ru';

import type { Locale as DateLocale } from 'date-fns';

import type { Locale } from './locale';

// date-fns' own names for the months. a module of its own rather than a line in constants/i18n, so
// that only the pages that print a date load them
export const DATE_LOCALES: Record<Locale, DateLocale> = { en: enUS, ru, de };
