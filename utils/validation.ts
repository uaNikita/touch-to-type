// every validator answers with a flat { field: rule } map, empty when the value is good, so a
// form composes the ones it needs with object spread. a rule is the name of what was broken
// rather than a sentence: app/components/Form/useAppForm words it in the visitor's language,
// which keeps this module free of i18n — server/auth.mts imports it for the length
export type ValidationMessage =
  | 'required'
  | 'email'
  | 'passwordLength'
  | 'passwordMix'
  | 'date'
  | 'mismatch'
  | 'phrase';

export type ValidationErrors = Record<string, ValidationMessage>;

// eslint-disable-next-line no-useless-escape
const emailPattern = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

// server/auth.mts hands the same number to better-auth. the form asked for 5 while the server
// asked for its default of 8, so a 5–7 character password passed one and failed the other
export const PASSWORD_MIN_LENGTH = 8;

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;

export const validateField = (name: string, val: unknown): ValidationErrors => (
  val ? {} : { [name]: 'required' }
);

export const validateEmail = (name: string, val: string | undefined): ValidationErrors => {
  if (!val) {
    return validateField(name, val);
  }

  return emailPattern.test(val) ? {} : { [name]: 'email' };
};

export const validatePassword = (name: string, val: string | undefined): ValidationErrors => {
  if (!val) {
    return validateField(name, val);
  }

  if (val.length < PASSWORD_MIN_LENGTH) {
    return { [name]: 'passwordLength' };
  }

  return passwordPattern.test(val) ? {} : { [name]: 'passwordMix' };
};

export const validateDate = (name: string, val: string | undefined): ValidationErrors => {
  if (!val) {
    return validateField(name, val);
  }

  return Number.isNaN(new Date(val).getTime()) ? { [name]: 'date' } : {};
};
