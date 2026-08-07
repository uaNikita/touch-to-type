import { useNavigate } from 'react-router';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'store/react';
import { validateField, validatePassword } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import setServerErrors from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';
import Button from 'components/Button';

import styles from './delete-account.module.scss';

interface DeleteAccountValues {
  deleteMyAccount: string;
  confirmNewPassword: string;
}

// nothing is read off a successful delete — a refusal is the only body that matters
interface DeleteAccountResponse {
  errors?: ValidationErrors;
}

const validate = (values: DeleteAccountValues): ValidationErrors => {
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

  const methods = useAppForm<DeleteAccountValues>(validate);

  const {
    handleSubmit,
    setError,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = (values: DeleteAccountValues) => {
    // the typed-out confirmation phrase is the form's own guard and never leaves the browser;
    // better-auth wants the password under `password`, and the cascades in the schema take
    // the settings, texts, sessions and keystrokes with the row
    const body = { password: values.confirmNewPassword };

    return fetchJSON<DeleteAccountResponse>('/api/auth/delete-user', { body })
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
