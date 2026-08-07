import type { FocusEvent } from 'react';

// the `input` / `meta` pair redux-form's <Field> used to hand down, and what RenderField
// is still written against. blocks/Form/Field is what translates react-hook-form into it,
// which is why RenderField needed no changes when redux-form went
export interface FieldInput {
  name: string;
  value?: string;
  checked?: boolean;
  onChange: (event: unknown) => void;
  onBlur: (event: FocusEvent) => void;
  onFocus: () => void;
}

export interface FieldMeta {
  // react-hook-form does not track focus, so Field holds this one locally
  active: boolean;
  error?: string;
  touched: boolean;
  valid: boolean;
  submitting: boolean;
  submitFailed: boolean;
  // nothing validates asynchronously; RenderField only reads it for a modifier class
  asyncValidating: boolean;
}
