import { useLocaleNavigate } from 'components/useLocale';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useFetchActions, useMainActions } from 'store/react';
import { validateField } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import { showRefusal } from 'components/Form/setServerErrors';
import type { Refusal } from 'components/Form/setServerErrors';
import RenderField from 'components/RenderField';
import Button from 'components/Button';

import styles from './delete-account.module.scss';

interface DeleteAccountValues {
  deleteMyAccount: string;
  password: string;
}

// the phrase is the visitor's language's own, so it arrives with the words rather than being one
const validate = (hasPassword: boolean, phrase: string) => (
  values: DeleteAccountValues,
): ValidationErrors => {
  const deleteMyAccountValue = values.deleteMyAccount;

  const errors = {
    ...validateField('deleteMyAccount', deleteMyAccountValue),
  };

  if (!errors.deleteMyAccount && deleteMyAccountValue !== phrase) {
    errors.deleteMyAccount = 'phrase';
  }

  // the password only has to be there: it was set under whatever the rules were back then
  return {
    ...errors,
    ...(hasPassword && validateField('password', values.password)),
  };
};

// an account made through *Continue with Google* has no password to confirm with. better-auth
// takes a recent sign-in instead, which is the same proof that it is really them
const DeleteAccountModal = ({ hasPassword }: { hasPassword: boolean }) => {
  const { logOut, fetchJSON } = useFetchActions();
  const { setGlobalMessage } = useMainActions();

  const navigate = useLocaleNavigate();
  const { t } = useTranslation();
  const phrase = t('settings.delete.phrase');

  const methods = useAppForm<DeleteAccountValues>(validate(hasPassword, phrase));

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
    const body = hasPassword ? { password: values.password } : {};

    // nothing is read off a successful delete — a refusal is the only body that matters. an
    // account with no password that asks from a session over a day old is refused with
    // SESSION_EXPIRED, which refusalOf words as signing in again rather than naming a session
    return fetchJSON<Refusal>('/api/auth/delete-user', { body })
      .then(res => {
        if (!res.ok) {
          showRefusal(setError, t, res.data, hasPassword ? 'password' : 'deleteMyAccount');

          return undefined;
        }

        // after the sign-out rather than beside it: `logOut` clears every slice when its own
        // request comes back, and a message set before that is one it wipes a moment later
        return logOut().then(() => {
          navigate('/');

          setGlobalMessage(t('messages.accountDeleted'));
        });
      });
  };

  return (
    <FormProvider {...methods}>
      <form className={styles.root} onSubmit={handleSubmit(submit)}>
        <p className={styles.title}>{t('settings.delete.sure')}</p>

        <Field
          name="deleteMyAccount"
          component={RenderField}
          type="text"
          label={t('settings.delete.verify', { phrase })}
        />

        {hasPassword && (
          <Field
            name="password"
            component={RenderField}
            type="password"
            label={t('settings.delete.password')}
          />
        )}

        <Button type="submit" disabled={!isValid} isLoader={isSubmitting}>
          {t('settings.delete.submit')}
        </Button>
      </form>
    </FormProvider>
  );
};

export default DeleteAccountModal;
