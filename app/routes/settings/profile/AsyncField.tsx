import { FormProvider } from 'react-hook-form';
import _ from 'lodash';

import { useActions, useSelector } from 'store/react';
import type { FetchResponse } from 'store/types';

import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import setServerErrors from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';

import { validateField } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';

// the fields of the user slice a profile field is allowed to stand for
type AsyncFieldName = 'name' | 'bio';

// one input per form, so the form only ever holds the field it was given
type AsyncFieldValues = Record<AsyncFieldName, string>;

// nothing is read off a successful save — a refusal is the only body that matters
interface AsyncFieldResponse {
  errors?: ValidationErrors;
}

export interface AsyncFieldProps {
  name: AsyncFieldName;
  type?: string;
  className?: string;
}

// a profile field is a one-input form of its own: it saves on blur rather than through a
// submit button, which is why each one reads the store and validates on its own.
//
// this was a factory that built a component and connected it on every call, so a render
// of the page above handed React a component type it had not seen before and every field
// remounted — losing whatever was half-typed in it
const AsyncField = ({ name, ...rest }: AsyncFieldProps) => {
  const saved = useSelector(({ user }) => user[name]);

  const { processSetUserSettings } = useActions();

  const methods = useAppForm<AsyncFieldValues>(
    values => ({ ...validateField(name, values[name]) }),
    { defaultValues: { [name]: saved } },
  );

  const { handleSubmit, setError } = methods;

  const submit = (values: AsyncFieldValues) => {
    const value = _.trim(values[name]);

    if (value === saved) {
      return false;
    }

    return processSetUserSettings({ [name]: value })
      .then(result => {
        // the action is the fork between the two ways state is persisted, so it answers
        // a response only on the api branch — the only one reachable from /settings,
        // which only a signed-in visitor reaches
        const res = result as FetchResponse<AsyncFieldResponse>;

        if (res.data && res.data.errors) {
          setServerErrors(setError, res.data.errors);
        }
      });
  };

  const fieldProps = {
    name,
    onBlur: handleSubmit(submit),
    component: RenderField,
    loader: true,
    label: _.upperFirst(name),
    ...rest,
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(submit)}>
        <Field {...fieldProps} />
      </form>
    </FormProvider>
  );
};

export default AsyncField;
