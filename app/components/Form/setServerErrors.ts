import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import type { ValidationErrors } from 'utils/validation';

// the api answers a bad request with a flat { field: message } map (see server/errors.mts).
// redux-form took that by throwing `new SubmissionError(errors)` from the submit handler;
// react-hook-form has no such channel, so the errors are pushed in one by one
const setServerErrors = <T extends FieldValues>(
  setError: UseFormSetError<T>,
  errors: ValidationErrors,
) => (
  Object.keys(errors).forEach(name => setError(name as Path<T>, {
    type: 'server',
    message: errors[name],
  }))
);

export default setServerErrors;

export interface Refusal {
  errors?: ValidationErrors;
  message?: string;
}

// better-auth refuses with `{ code, message }` rather than our field map, and a form that only
// looked for `errors` stayed silent on every one of those. so the caller names the field a
// refusal without a field of its own is shown under
export const showRefusal = <T extends FieldValues>(
  setError: UseFormSetError<T>,
  data: Refusal | undefined,
  field: Path<T>,
) => {
  if (data?.errors) {
    setServerErrors(setError, data.errors);

    return;
  }

  setError(field, {
    type: 'server',
    message: data?.message ?? 'That did not go through. Try again in a moment.',
  });
};
