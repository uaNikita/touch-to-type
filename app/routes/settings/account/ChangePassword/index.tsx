import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useFetchActions, useMainActions } from 'store/react';
import { validateField, validatePassword } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import { showRefusal } from 'components/Form/setServerErrors';
import type { Refusal } from 'components/Form/setServerErrors';
import Button from 'components/Button';
import RenderField from 'components/RenderField';

import styles from './change-password.module.scss';

interface ChangePasswordValues {
  old_password: string;
  new_password: string;
  confirmNewPassword: string;
}

const validate = (values: ChangePasswordValues): ValidationErrors => {
  const errors: ValidationErrors = {};

  const { new_password: newPassword, confirmNewPassword } = values;

  if (newPassword !== confirmNewPassword) {
    errors.confirmNewPassword = 'mismatch';
  }

  return {
    ...errors,
    // the old one only has to be there: it was set under whatever the rules were back then
    ...validateField('old_password', values.old_password),
    ...validatePassword('new_password', values.new_password),
    ...validatePassword('confirmNewPassword', values.confirmNewPassword),
  };
};

const ChangePassword = () => {
  const { fetchJSON } = useFetchActions();
  const { setGlobalMessage } = useMainActions();
  const { t } = useTranslation();

  const methods = useAppForm<ChangePasswordValues>(validate);

  const {
    handleSubmit,
    setError,
    reset,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = (values: ChangePasswordValues) => {
    // better-auth names them currentPassword and newPassword; the form's own field names stay
    // as they are, since they carry the ids and the validation messages
    const body = {
      currentPassword: values.old_password,
      newPassword: values.new_password,
    };

    // nothing is read off a successful change — a refusal is the only body that matters
    return fetchJSON<Refusal>('/api/auth/change-password', { body })
      .then(res => {
        if (res.ok) {
          setGlobalMessage(t('messages.passwordChanged'));

          reset();
        }
        else {
          showRefusal(
            setError,
            t,
            res.data,
            res.data?.code === 'INVALID_PASSWORD' ? 'old_password' : 'new_password',
          );
        }
      });
  };

  return (
    <FormProvider {...methods}>
      <form className={styles.root} onSubmit={handleSubmit(submit)}>
        <h3 className={styles.title}>
          {t('settings.password.title')}
        </h3>

        <Field
          name="old_password"
          component={RenderField}
          type="password"
          label={t('settings.password.old')}
        />

        <Field
          name="new_password"
          component={RenderField}
          type="password"
          label={t('settings.password.new')}
        />

        <Field
          name="confirmNewPassword"
          component={RenderField}
          type="password"
          label={t('settings.password.confirm')}
        />

        <Button
          className={styles.button}
          type="submit"
          disabled={!isValid}
          isLoader={isSubmitting}
        >
          {t('settings.password.submit')}
        </Button>
      </form>
    </FormProvider>
  );
};

export default ChangePassword;
