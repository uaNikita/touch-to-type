import { useForm } from 'react-hook-form';
import type {
  FieldValues,
  Resolver,
  ResolverResult,
  UseFormProps,
  UseFormReturn,
} from 'react-hook-form';

import type { ValidationErrors } from 'utils/validation';

type Validate<T extends FieldValues> = (values: T) => ValidationErrors;

// every validator in utils/validation returns a flat { field: message } map, and the forms
// compose them with object spread. that shape is worth keeping, so it is adapted here
// rather than rewritten into per-field rules
const toResolver = <T extends FieldValues>(validate?: Validate<T>): Resolver<T> => values => {
  const flat = validate ? validate(values) : {};

  const errors = Object.keys(flat).reduce<Record<string, { type: string; message: string }>>(
    (acc, name) => {
      if (flat[name]) {
        acc[name] = { type: 'validate', message: flat[name] };
      }

      return acc;
    },
    {},
  );

  return { values, errors } as ResolverResult<T>;
};

// mode: 'onChange' because the forms disable their submit button through isValid, which
// otherwise would not be computed until a submit had already been attempted
export default <T extends FieldValues>(
  validate?: Validate<T>,
  options?: UseFormProps<T>,
): UseFormReturn<T> => useForm<T>({
  mode: 'onChange',
  resolver: toResolver(validate),
  ...options,
});
