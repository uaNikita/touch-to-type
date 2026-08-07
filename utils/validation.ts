// every validator answers with a flat { field: message } map, empty when the value is
// good, so a form composes the ones it needs with object spread. app/components/Form/useAppForm
// is what adapts that shape to react-hook-form's resolver
export type ValidationErrors = Record<string, string>;

// eslint-disable-next-line no-useless-escape
const emailPattern = /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{5,}$/;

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

  if (val.length < 5) {
    return { [name]: 'Must have 5 or more characters' };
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
