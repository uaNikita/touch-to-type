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
  password: string;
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
    ...validatePassword('password', values.password),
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
    // better-auth wants the account password under `password`, and the cascades in the schema
    // take the settings, sessions, keystrokes and race results with the row.
    //
    // the field is `password` rather than the `confirmNewPassword` it was named after: there is
    // no new password here, and /settings/account already has a field of that name in the form
    // behind this modal — two controls with one `field-` id, so the label in front reached the
    // input behind
    const body = { password: values.password };

    return fetchJSON<DeleteAccountResponse>('/api/auth/delete-user', { body })
      .then(res => {
        if (!res.ok) {
          if (res.data.errors) {
            setServerErrors(setError, res.data.errors);
          }

          return undefined;
        }

        // after the sign-out rather than beside it: `logOut` clears every slice when its own
        // request comes back, and a message set before that is one it wipes a moment later
        return logOut().then(() => {
          navigate('/');

          setGlobalMessage('Your account has been deleted.');
        });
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
          name="password"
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
