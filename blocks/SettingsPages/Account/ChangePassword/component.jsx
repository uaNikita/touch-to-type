import { FormProvider } from 'react-hook-form';

import { useActions } from 'ReduxUtils/react';
import { validatePassword } from 'Utils/validation';
import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import setServerErrors from 'Blocks/Form/setServerErrors';
import Button from 'Blocks/Button/component';
import RenderField from 'Blocks/RenderField/component';

import styles from './change-password.module.scss';

const validate = values => {
  const errors = {};

  const { new_password: newPassword, confirmNewPassword } = values;

  if (newPassword !== confirmNewPassword) {
    errors.confirmNewPassword = 'Password does not match';
  }

  return {
    ...errors,
    ...validatePassword('old_password', values.old_password),
    ...validatePassword('new_password', values.new_password),
    ...validatePassword('confirmNewPassword', values.confirmNewPassword),
  };
};

const Block = () => {
  const { fetchJSON, setGlobalMessage } = useActions();

  const methods = useAppForm(validate);

  const {
    handleSubmit,
    setError,
    reset,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = values => {
    const body = { ...values };

    delete body.confirmNewPassword;

    return fetchJSON('/user/change-password', { body })
      .then(res => {
        if (res.ok) {
          setGlobalMessage('Password was changed');

          reset();

          // remove focus from fields
          window.focus();
        }
        else if (res.data.errors) {
          setServerErrors(setError, res.data.errors);
        }
      });
  };

  return (
    <FormProvider {...methods}>
      <form className={styles.root} onSubmit={handleSubmit(submit)}>
        <h3 className={styles.title}>
          Change password
        </h3>

        <Field
          name="old_password"
          component={RenderField}
          type="password"
          label="Old password"
        />

        <Field
          name="new_password"
          component={RenderField}
          type="password"
          label="New password"
        />

        <Field
          name="confirmNewPassword"
          component={RenderField}
          type="password"
          label="Confirm new password"
        />

        <Button
          className={styles.button}
          type="submit"
          disabled={!isValid}
          isLoader={isSubmitting}
        >
          Update password
        </Button>
      </form>
    </FormProvider>
  );
};

export default Block;
