import { FormProvider } from 'react-hook-form';
import _ from 'lodash';

import { useActions, useSelector } from 'ReduxUtils/react';

import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import setServerErrors from 'Blocks/Form/setServerErrors';
import RenderField from 'Blocks/RenderField/component';

import { validateField } from 'Utils/validation';

// a profile field is a one-input form of its own: it saves on blur rather than through a
// submit button, which is why each one reads the store and validates on its own.
//
// this was a factory that built a component and connected it on every call, so a render
// of the page above handed React a component type it had not seen before and every field
// remounted — losing whatever was half-typed in it
const AsyncField = ({ name, ...rest }) => {
  const saved = useSelector(({ user }) => user[name]);

  const { processSetUserSettings } = useActions();

  const methods = useAppForm(
    values => ({ ...validateField(name, values[name]) }),
    { defaultValues: { [name]: saved } },
  );

  const { handleSubmit, setError } = methods;

  const submit = values => {
    const value = _.trim(values[name]);

    if (value === saved) {
      return false;
    }

    return processSetUserSettings({ [name]: value })
      .then(res => {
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
