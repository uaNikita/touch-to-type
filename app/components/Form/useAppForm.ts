import { useForm } from 'react-hook-form';
import type {
  FieldValues,
  Resolver,
  ResolverResult,
  UseFormProps,
  UseFormReturn,
} from 'react-hook-form';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import { PASSWORD_MIN_LENGTH } from 'utils/validation';
import type { ValidationErrors, ValidationMessage } from 'utils/validation';

type Validate<T extends FieldValues> = (values: T) => ValidationErrors;

// a validator names the rule a value broke, and this is where it becomes words
const wordsFor = (t: TFunction, message: ValidationMessage) => (
  message === 'passwordLength'
    ? t('validation.passwordLength', { count: PASSWORD_MIN_LENGTH })
    : t(`validation.${message}`)
);

// every validator in utils/validation returns a flat { field: rule } map, and the forms
// compose them with object spread. that shape is worth keeping, so it is adapted here
// rather than rewritten into per-field rules
const toResolver = <T extends FieldValues>(
  t: TFunction,
  validate?: Validate<T>,
): Resolver<T> => values => {
  const flat = validate ? validate(values) : {};

  const errors = Object.keys(flat).reduce<Record<string, { type: string; message: string }>>(
    (acc, name) => {
      if (flat[name]) {
        acc[name] = { type: 'validate', message: wordsFor(t, flat[name]) };
      }

      return acc;
    },
    {},
  );

  return { values, errors } as ResolverResult<T>;
};

// mode: 'onChange' because the forms disable their submit button through isValid, which
// otherwise would not be computed until a submit had already been attempted. the resolver is
// built every render, which react-hook-form picks up, so it always words in the page's language
export default <T extends FieldValues>(
  validate?: Validate<T>,
  options?: UseFormProps<T>,
): UseFormReturn<T> => {
  const { t } = useTranslation();

  return useForm<T>({
    mode: 'onChange',
    resolver: toResolver(t, validate),
    ...options,
  });
};
