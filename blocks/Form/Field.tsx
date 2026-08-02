import React, { useState } from 'react';
import type { ElementType, FocusEvent } from 'react';
import { useController } from 'react-hook-form';

import type { FieldInput, FieldMeta } from './types';

interface FieldProps {
  component: ElementType;
  name: string;
  type?: string;
  normalize?: (value: string) => string;
  // redux-form called this with (event, newValue); three call sites read the second
  // argument and one reads the event, so both are still passed
  onChange?: (event: unknown, value: unknown) => void;
  onBlur?: (event: FocusEvent) => void;
  onFocus?: () => void;
  [prop: string]: unknown;
}

// RenderField is written against the two props redux-form's <Field> used to pass, `input`
// and `meta`. react-hook-form carries the same information under other names, so the
// translation lives here and RenderField needs no changes.
// `active` is the one thing react-hook-form does not track, so it is held locally.
const Field = (props: FieldProps) => {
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

  const handleChange = (e: unknown) => {
    const target = (e as { target?: HTMLInputElement } | null)?.target;

    let value = target ? target.value : e;

    if (checkbox) {
      value = target!.checked;
    }
    else if (normalize) {
      value = normalize(value as string);
    }

    field.onChange(value);

    if (onChange) {
      onChange(e, value);
    }
  };

  const handleBlur = (e: FocusEvent) => {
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

  const input: FieldInput = {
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

  const meta: FieldMeta = {
    active,
    error: fieldState.error && fieldState.error.message,
    touched: fieldState.isTouched,
    valid: !fieldState.invalid,
    submitting: formState.isSubmitting,
    // redux-form raised this when a submit was attempted and did not go through. the
    // submit button is disabled while the form is invalid, so in practice that means
    // the server answered with field errors
    submitFailed: formState.isSubmitted && Object.keys(formState.errors).length > 0,
    asyncValidating: false,
  };

  return <Control {...rest} type={type} input={input} meta={meta} />;
};

export default Field;
