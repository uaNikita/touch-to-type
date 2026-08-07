import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

import type { ValidationErrors } from 'utils/validation';

// the api answers a bad request with a flat { field: message } map (see server/errors.mts).
// redux-form took that by throwing `new SubmissionError(errors)` from the submit handler;
// react-hook-form has no such channel, so the errors are pushed in one by one
export default <T extends FieldValues>(
  setError: UseFormSetError<T>,
  errors: ValidationErrors,
) => (
  Object.keys(errors).forEach(name => setError(name as Path<T>, {
    type: 'server',
    message: errors[name],
  }))
);
