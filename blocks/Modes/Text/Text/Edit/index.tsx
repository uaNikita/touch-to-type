import { useNavigate } from 'react-router-dom';
import { FormProvider } from 'react-hook-form';

import { useActions, useSelector } from 'store/react';
import type { TextUpdate } from 'store/types';
import { validateField } from 'utils/validation';
import type { ValidationErrors } from 'utils/validation';
import Field from 'blocks/Form/Field';
import useAppForm from 'blocks/Form/useAppForm';
import RenderField from 'blocks/RenderField';
import Button from 'blocks/Button';

import styles from './edit-text.module.scss';

interface EditProps {
  id: number;
  last: string;
  typed: string;
}

const validate = (values: TextUpdate): ValidationErrors => ({
  ...validateField('text', values.text),
});

const Block = ({ id, last, typed }: EditProps) => {
  const selectedId = useSelector(({ text }) => text.selectedId);

  const { processUpdateText: updateText } = useActions();

  const navigate = useNavigate();

  const methods = useAppForm<TextUpdate>(validate, { defaultValues: { text: typed + last } });

  const {
    handleSubmit,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = (values: TextUpdate) => {
    updateText(id, values);

    navigate(`/text/${id}`);
  };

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
          <Button type="submit" className="button" disabled={!isValid} isLoader={isSubmitting}>Save</Button>

          {id !== selectedId && (
            <>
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
            </>
          )}
        </div>
      </form>
    </FormProvider>
  );
};

export default Block;
