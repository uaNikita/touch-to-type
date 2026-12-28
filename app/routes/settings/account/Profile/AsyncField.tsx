import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import * as _ from 'lodash-es';

import { useFetchActions, useSelector, useUserActions } from 'store/react';

import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import { showRefusal } from 'components/Form/setServerErrors';
import type { Refusal } from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';

import { validateField } from 'utils/validation';

// the fields of the user slice a profile field is allowed to stand for
type AsyncFieldName = 'name' | 'bio';

// one input per form, so the form only ever holds the field it was given
type AsyncFieldValues = Record<AsyncFieldName, string>;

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

  const { setUserState } = useUserActions();
  const { fetchJSON } = useFetchActions();
  const { t } = useTranslation();

  // an account needs a name, and a bio is allowed to be emptied again
  const methods = useAppForm<AsyncFieldValues>(
    values => (name === 'name' ? validateField(name, values[name]) : {}),
    { defaultValues: { [name]: saved } },
  );

  const { handleSubmit, setError } = methods;

  // both columns sit on better-auth's own user row, so they are saved through its endpoint.
  // they used to go to PATCH /api/user with the settings, which never read them: the field
  // looked saved until the next page load
  const submit = (values: AsyncFieldValues) => {
    const value = _.trim(values[name]);

    if (value === (saved ?? '')) {
      return false;
    }

    return fetchJSON<Refusal>('/api/auth/update-user', { body: { [name]: value } })
      .then(res => {
        if (res.ok) {
          setUserState({ [name]: value });
        }
        else {
          showRefusal(setError, t, res.data, name);
        }
      });
  };

  const fieldProps = {
    name,
    onBlur: handleSubmit(submit),
    component: RenderField,
    loader: true,
    label: t(`settings.profile.${name}`),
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
