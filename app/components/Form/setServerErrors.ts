import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { TFunction } from 'i18next';

// what the api answers a bad request with: a flat { field: message } map, already worded (see
// server/errors.mts)
export type FieldErrors = Record<string, string>;

// redux-form took that by throwing `new SubmissionError(errors)` from the submit handler;
// react-hook-form has no such channel, so the errors are pushed in one by one
const setServerErrors = <T extends FieldValues>(
  setError: UseFormSetError<T>,
  errors: FieldErrors,
) => (
  Object.keys(errors).forEach(name => setError(name as Path<T>, {
    type: 'server',
    message: errors[name],
  }))
);

export default setServerErrors;

export interface Refusal {
  errors?: FieldErrors;
  code?: string;
  message?: string;
}

// the codes better-auth can answer one of these forms with. its own message is english and
// written for a developer, so a code on this list is worded here instead, and anything else
// gets the line that promises nothing
const REFUSALS = [
  'INVALID_EMAIL_OR_PASSWORD',
  'INVALID_PASSWORD',
  'INVALID_EMAIL',
  'USER_ALREADY_EXISTS',
  'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
  'PASSWORD_TOO_SHORT',
  'PASSWORD_TOO_LONG',
  'INVALID_TOKEN',
  'TOKEN_EXPIRED',
  'SESSION_EXPIRED',
  'EMAIL_ALREADY_VERIFIED',
] as const;

export const refusalOf = (t: TFunction, data?: Refusal) => {
  const code = REFUSALS.find(known => known === data?.code);

  return code ? t(`refusals.${code}`) : t('refusals.generic');
};

// better-auth refuses with `{ code, message }` rather than our field map, and a form that only
// looked for `errors` stayed silent on every one of those. so the caller names the field a
// refusal without a field of its own is shown under
export const showRefusal = <T extends FieldValues>(
  setError: UseFormSetError<T>,
  t: TFunction,
  data: Refusal | undefined,
  field: Path<T>,
) => {
  if (data?.errors) {
    setServerErrors(setError, data.errors);

    return;
  }

  setError(field, { type: 'server', message: refusalOf(t, data) });
};
