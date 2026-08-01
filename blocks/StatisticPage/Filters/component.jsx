import React from 'react';
import _ from 'lodash';
import { FormProvider } from 'react-hook-form';

import { keyboards } from 'Constants/languages';
import { validateDate } from 'Utils/validation';

import Field from 'Blocks/Form/Field';
import useAppForm from 'Blocks/Form/useAppForm';
import RenderField from 'Blocks/RenderField/component';
import DayPickerField from '../DayPickerField/component';

import styles from './filters.module.styl';

const validate = values => ({
  ...validateDate('from', values.from),
  ...validateDate('to', values.to),
});

const withAll = options => [
  <option key="all" value="">All</option>,
  ...options,
];

const modesOptions = withAll(['syllable', 'text', 'game'].map(name => (
  <option key={name} value={name}>
    {name}
  </option>
)));

const keyboardsOptions = withAll(_.map(keyboards, ({ name }) => (
  <option key={name} value={name}>
    {_.lowerCase(name)}
  </option>
)));

// the charts live in a class with its own lifecycle, so the filters are their own form and
// only report the four values upwards. nothing here is submitted — validateDate runs so a
// half-typed date shows its format hint
const Block = props => {
  const {
    onChangeMode,
    onChangeKeyboard,
    onChangeFrom,
    onChangeTo,
  } = props;

  const methods = useAppForm(validate);

  return (
    <FormProvider {...methods}>
      <div className={styles.filters}>
        <Field
          onChange={onChangeMode}
          name="mode"
          component={RenderField}
          type="select"
          label="Mode"
        >
          {modesOptions}
        </Field>

        <Field
          onChange={onChangeKeyboard}
          name="keyboard"
          component={RenderField}
          type="select"
          label="Keyboard"
        >
          {keyboardsOptions}
        </Field>

        <DayPickerField
          name="from"
          label="From"
          setValue={methods.setValue}
          onChange={onChangeFrom}
        />

        <DayPickerField
          name="to"
          label="To"
          setValue={methods.setValue}
          onChange={onChangeTo}
        />
      </div>
    </FormProvider>
  );
};

export default Block;
