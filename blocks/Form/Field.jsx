import React, { useState } from 'react';
import { useController } from 'react-hook-form';

// RenderField is written against the two props redux-form's <Field> used to pass, `input`
// and `meta`. react-hook-form carries the same information under other names, so the
// translation lives here and RenderField needs no changes.
// `active` is the one thing react-hook-form does not track, so it is held locally.
const Field = props => {
  const {
    component: Control,
    name,
    type,
    normalize,
    onChange,
    onBlur,
    onFocus,
    ...rest
  } = props;

  const [active, setActive] = useState(false);

  // no control prop: useController reads it from the FormProvider the form sets up
  const { field, fieldState, formState } = useController({ name });

  const checkbox = type === 'checkbox';

  const handleChange = e => {
    let value = e && e.target ? e.target.value : e;

    if (checkbox) {
      value = e.target.checked;
    }
    else if (normalize) {
      value = normalize(value);
    }

    field.onChange(value);

    // redux-form called this with (event, newValue); three call sites read the second
    // argument and one reads the event, so both are still passed
    if (onChange) {
      onChange(e, value);
    }
  };

  const handleBlur = e => {
    setActive(false);

    field.onBlur();

    if (onBlur) {
      onBlur(e);
    }
  };

  const handleFocus = () => {
    setActive(true);

    if (onFocus) {
      onFocus();
    }
  };

  const input = {
    name,
    onChange: handleChange,
    onBlur: handleBlur,
    onFocus: handleFocus,
  };

  if (checkbox) {
    input.checked = Boolean(field.value);
  }
  else {
    // an undefined value would leave React calling the control uncontrolled at first
    input.value = field.value == null ? '' : field.value;
  }

  if (typeof Control === 'string') {
    return React.createElement(Control, { ...input, type, ...rest });
  }

  const meta = {
    active,
    error: fieldState.error && fieldState.error.message,
    touched: fieldState.isTouched,
    valid: !fieldState.invalid,
    submitting: formState.isSubmitting,
    // redux-form raised this when a submit was attempted and did not go through. the
    // submit button is disabled while the form is invalid, so in practice that means
    // the server answered with field errors
    submitFailed: formState.isSubmitted && Object.keys(formState.errors).length > 0,
    // nothing validates asynchronously; RenderField only reads it for a modifier class
    asyncValidating: false,
  };

  return <Control {...rest} type={type} input={input} meta={meta} />;
};

export default Field;
