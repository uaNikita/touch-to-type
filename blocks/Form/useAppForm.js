import { useForm } from 'react-hook-form';

// every validator in utils/validation returns a flat { field: message } map, and the forms
// compose them with object spread. that shape is worth keeping, so it is adapted here
// rather than rewritten into per-field rules
const toResolver = validate => values => {
  const flat = validate ? validate(values) : {};

  const errors = Object.keys(flat).reduce((acc, name) => {
    if (flat[name]) {
      acc[name] = { type: 'validate', message: flat[name] };
    }

    return acc;
  }, {});

  return { values, errors };
};

// mode: 'onChange' because the forms disable their submit button through isValid, which
// otherwise would not be computed until a submit had already been attempted
export default (validate, options) => useForm({
  mode: 'onChange',
  resolver: toResolver(validate),
  ...options,
});
