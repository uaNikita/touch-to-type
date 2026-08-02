import { useNavigate } from 'react-router-dom';
import { FormProvider } from 'react-hook-form';

import { useActions, useSelector } from 'ReduxUtils/react';
import { validateField } from 'Utils/validation';
import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import RenderField from 'Blocks/RenderField/component';
import Button from 'Blocks/Button/component';

import styles from './edit-text.module.scss';

const validate = values => ({
  ...validateField('text', values.text),
});

const Block = ({ id, last, typed }) => {
  const selectedId = useSelector(({ text }) => text.selectedId);

  const { processUpdateText: updateText } = useActions();

  const navigate = useNavigate();

  const methods = useAppForm(validate, { defaultValues: { text: typed + last } });

  const {
    handleSubmit,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = values => {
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
