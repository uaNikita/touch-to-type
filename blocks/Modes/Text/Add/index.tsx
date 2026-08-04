import { useNavigate } from 'react-router';
import { FormProvider } from 'react-hook-form';

import { useActions } from 'store/react';
import type { TextUpdate } from 'store/types';
import { validateField } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'blocks/Form/Field';
import useAppForm from 'blocks/Form/useAppForm';
import RenderField from 'blocks/RenderField';
import Button from 'blocks/Button';
import { copy, pageMeta } from 'constants/meta';

import type { Route } from './+types/index';

import styles from './add-text.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.text);

const validate = (values: TextUpdate): ValidationErrors => ({
  ...validateField('text', values.text),
});

const Block = () => {
  const { processAddText } = useActions();

  const navigate = useNavigate();

  const methods = useAppForm<TextUpdate>(validate);

  const {
    handleSubmit,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = (values: TextUpdate) => (
    processAddText(values)
      .then(() => navigate('/text/list'))
  );

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(submit)}>
        <Field
          name="text"
          type="textarea"
          placeholder="Text"
          className={styles.text}
          component={RenderField}
        />

        <div className={styles.actions}>
          <Button
            type="submit"
            className="button"
            disabled={!isValid}
            isLoader={isSubmitting}
          >
            Add text
          </Button>
          <label className={styles.select} htmlFor="select">
            <Field
              id="select"
              className={styles['select-input']}
              name="select"
              component="input"
              type="checkbox"
            />
            and select
          </label>
        </div>
      </form>
    </FormProvider>
  );
};

export default Block;
