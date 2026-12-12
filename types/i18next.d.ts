import type en from '../constants/i18n/en.json';

// types every key and every {{value}} against the english file, so `t('nope')` and a missing
// `{ level }` are compile errors. the other locales are checked against it by a test instead —
// their plurals have other keys (`_few`, `_many`), which a type of the same shape could not allow
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
  }
}
