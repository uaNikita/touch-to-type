import { useNavigate } from 'react-router-dom';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'store/react';
import { validateField, validatePassword } from 'utils/validation';
import Field from 'blocks/Form/Field';
import useAppForm from 'blocks/Form/useAppForm';
import setServerErrors from 'blocks/Form/setServerErrors';
import RenderField from 'blocks/RenderField';
import Button from 'blocks/Button';

import styles from './delete-account.module.scss';

const validate = values => {
  const deleteMyAccountValue = values.deleteMyAccount;

  const errors = {
    ...validateField('deleteMyAccount', deleteMyAccountValue),
  };

  if (!errors.deleteMyAccount && deleteMyAccountValue !== 'delete my account') {
    errors.deleteMyAccount = 'Message is wrong';
  }

  return {
    ...errors,
    ...validatePassword('confirmNewPassword', values.confirmNewPassword),
  };
};

const DeleteAccountModal = () => {
  const { logOut, fetchJSON, setGlobalMessage } = useActions();

  const navigate = useNavigate();

  const methods = useAppForm(validate);

  const {
    handleSubmit,
    setError,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = values => {
    const body = { ...values };

    delete body.deleteMyAccount;

    return fetchJSON('/user/delete', { body })
      .then(res => {
        if (res.ok) {
          logOut();

          navigate('/');

          setGlobalMessage('Accound was deleted');
        }
        else if (res.data.errors) {
          setServerErrors(setError, res.data.errors);
        }
      });
  };

  return (
    <FormProvider {...methods}>
      <form className={styles.root} onSubmit={handleSubmit(submit)}>
        <p className={styles.title}>Are you sure you want to do this?</p>

        <Field
          name="deleteMyAccount"
          component={RenderField}
          type="text"
          label='To verify, type "delete my account"'
        />

        <Field
          name="confirmNewPassword"
          component={RenderField}
          type="password"
          label="Confirm your password"
        />

        <Button type="submit" disabled={!isValid} isLoader={isSubmitting}>
          Delete my account
        </Button>
      </form>
    </FormProvider>
  );
};

export default DeleteAccountModal;
