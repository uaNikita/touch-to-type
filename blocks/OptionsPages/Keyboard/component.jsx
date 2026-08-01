import React from 'react';
import _ from 'lodash';
import { FormProvider } from 'react-hook-form';

import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import RenderField from 'Blocks/RenderField/component';
import Key from 'Blocks/Key/component';

import { keyboards } from 'Constants/languages';

import styles from './keyboard.module.styl';

const keyboardsNames = _.map(keyboards, ({ name }) => name);

const Block = ({ keys, setKeyboard, initialValues }) => {
  // nothing to validate and nothing to submit — the form is here only so the select
  // holds the layout the user picked while the keypad below redraws
  const methods = useAppForm(null, { defaultValues: initialValues });

  const keyNodes = keys.map(obj => {
    const keyProps = {
      className: 'keyboard__key',
      'data-key': obj.id,
    };

    return (
      <Key
        key={obj.id}
        type={obj.type}
        char={obj.key}
        shiftChar={obj.shiftKey}
        {...keyProps}
      />
    );
  });

  return (
    <FormProvider {...methods}>
      <Field
        className={styles.field}
        onChange={e => setKeyboard(e.target.value)}
        name="keyboard"
        component={RenderField}
        type="select"
        label="Layout"
      >
        {keyboardsNames.map(name => (
          <option key={name} value={name}>
            {_.lowerCase(name)}
          </option>
        ))}
      </Field>

      <div className="keyboard">
        {keyNodes}
      </div>
    </FormProvider>
  );
};

export default Block;
