import type { ChangeEvent } from 'react';
import _ from 'lodash';
import { FormProvider } from 'react-hook-form';

import { useActions, useSelector } from 'store/react';
import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import RenderField from 'components/RenderField';
import Key from 'components/Key';

import { keyboards } from 'constants/languages';

import styles from './keyboard.module.scss';

interface KeyboardFormValues {
  keyboard: string;
}

const keyboardsNames = _.map(keyboards, ({ name }) => name);

const Block = () => {
  const { keys, keyboard } = useSelector(({ main, user }) => ({
    keys: main.keys,
    keyboard: user.keyboard,
  }));

  const { processSetUserSettings, getKeysFromKeyboard, initLessons } = useActions();

  const setKeyboard = (newKeyboard: string) => {
    processSetUserSettings({ keyboard: newKeyboard });

    getKeysFromKeyboard();

    initLessons();
  };

  // nothing to validate and nothing to submit — the form is here only so the select
  // holds the layout the user picked while the keypad below redraws
  const methods = useAppForm<KeyboardFormValues>(undefined, { defaultValues: { keyboard } });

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
        onChange={e => setKeyboard((e as ChangeEvent<HTMLSelectElement>).target.value)}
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
