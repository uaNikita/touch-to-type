import React from 'react';
import { FormProvider } from 'react-hook-form';

import { validateField } from 'Utils/validation';
import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import RenderField from 'Blocks/RenderField/component';
import Button from 'Blocks/Button/component';

import styles from './edit-text.module.styl';

const validate = values => ({
  ...validateField('text', values.text),
});

const Block = props => {
  const {
    id,
    selectedId,
    updateText,
    initialValues,
    history: {
      push,
    },
  } = props;

  const methods = useAppForm(validate, { defaultValues: initialValues });

  const {
    handleSubmit,
    formState: {
      isSubmitting,
      isValid,
    },
  } = methods;

  const submit = values => {
    updateText(id, values);

    push('/mode/text');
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
              {/* eslint-disable-next-line */}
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
