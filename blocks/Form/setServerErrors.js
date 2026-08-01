// the api answers a bad request with a flat { field: message } map (see server/errors.js).
// redux-form took that by throwing `new SubmissionError(errors)` from the submit handler;
// react-hook-form has no such channel, so the errors are pushed in one by one
export default (setError, errors) => (
  Object.keys(errors).forEach(name => setError(name, {
    type: 'server',
    message: errors[name],
  }))
);
