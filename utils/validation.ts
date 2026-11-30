// every validator answers with a flat { field: message } map, empty when the value is
// good, so a form composes the ones it needs with object spread. app/components/Form/useAppForm
// is what adapts that shape to react-hook-form's resolver
export type ValidationErrors = Record<string, string>;

// eslint-disable-next-line no-useless-escape
const emailPattern = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

// server/auth.mts hands the same number to better-auth. the form asked for 5 while the server
// asked for its default of 8, so a 5–7 character password passed one and failed the other
export const PASSWORD_MIN_LENGTH = 8;

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/;

export const validateField = (name: string, val: unknown): ValidationErrors => (
  val ? {} : { [name]: 'Please fill out this field' }
);

export const validateEmail = (name: string, val: string | undefined): ValidationErrors => {
  if (!val) {
    return validateField(name, val);
  }

  return emailPattern.test(val) ? {} : { [name]: 'Please enter a valid email address' };
};

export const validatePassword = (name: string, val: string | undefined): ValidationErrors => {
  if (!val) {
    return validateField(name, val);
  }

  if (val.length < PASSWORD_MIN_LENGTH) {
    return { [name]: `Must have ${PASSWORD_MIN_LENGTH} or more characters` };
  }

  return passwordPattern.test(val)
    ? {}
    : { [name]: 'Must contain one upper and lower letters, one number' };
};

export const validateDate = (name: string, val: string | undefined): ValidationErrors => {
  if (!val) {
    return validateField(name, val);
  }

  return Number.isNaN(new Date(val).getTime())
    ? { [name]: 'Bad format, try YYYY-MM-DD, example: 2018-05-15' }
    : {};
};
