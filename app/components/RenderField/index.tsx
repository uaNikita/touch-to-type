import { Component } from 'react';
import type { InputHTMLAttributes, MouseEvent, ReactNode } from 'react';
import classNames from 'classnames';
import { Translation } from 'react-i18next';

import type { FieldInput, FieldMeta } from 'components/Form/types';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';

import SaveLoader from './SaveLoader';

import './field.scss';

interface RenderFieldProps {
  input: FieldInput;
  meta: FieldMeta;
  label?: ReactNode;
  type?: string;
  className?: string;
  children?: ReactNode;
  placeholder?: string;
  loader?: boolean;
  onUpdate?: (input: FieldInput, meta: FieldMeta) => void;
}

interface RenderFieldState {
  showPassword: boolean;
}

class RenderField extends Component<RenderFieldProps, RenderFieldState> {
  state = {
    showPassword: false,
  };

  componentDidUpdate() {
    const {
      props: {
        input,
        meta,
        onUpdate,
      },
    } = this;

    if (onUpdate) {
      onUpdate(input, meta);
    }
  }

  passwordHandleClick = (e: MouseEvent) => {
    e.preventDefault();

    this.setState(prevState => ({
      showPassword: !prevState.showPassword,
    }));
  };

  render() {
    const {
      props: {
        loader,
        input,
        label,
        type,
        className,
        children,
        placeholder,
        meta: {
          submitting,
          submitFailed,
          asyncValidating,
          touched,
          error,
          active,
          valid,
        },
      },
      state: {
        showPassword,
      },
    } = this;

    let showError;
    let showHint;

    if (submitFailed) {
      showError = true;
    }
    else if (error && input.value && touched) {
      showHint = true;
    }

    const fieldClass = classNames(
      'field__wrapper',
      {
        field__wrapper_active: active,
        field__wrapper_error: showError,
        field__wrapper_valid: touched && !active && valid,
        field__wrapper_async: asyncValidating,
      },
    );

    const id = `field-${input.name}`;
    const hintId = `${id}-hint`;
    // a failed submit marks the whole form, so this field is only wrong if it has a sentence of
    // its own — otherwise every field of it would be read out as invalid after one bad answer
    const shown = (showHint || showError) && Boolean(error);

    // what a screen reader hears about the control besides its name: whether it is wrong, and
    // the sentence saying why — tied to it by id, since the sentence is not inside the label
    const described = {
      'aria-invalid': shown || undefined,
      'aria-describedby': shown ? hintId : undefined,
    };

    let control;

    if (type === 'select') {
      // the browser's own drawing is taken off the select, so its text starts where an input's
      // does, and the arrow is ours — the same one the layout picker draws
      control = (
        <>
          <select
            className="field__control field__control_select"
            {...input}
            {...described}
            id={id}
          >
            {children}
          </select>
          <ChevronDown className="field__chevron" aria-hidden />
        </>
      );
    }
    else {
      const controlProps: InputHTMLAttributes<HTMLElement> & FieldInput = {
        ...input,
        ...described,
        className: 'field__control',
        type,
        id,
        placeholder,
      };

      if (type === 'textarea') {
        controlProps.className = classNames(controlProps.className, 'field__control_textarea');

        control = <textarea {...controlProps} />;
      }
      else {
        controlProps.className = classNames(controlProps.className, 'field__control_input');

        if (type === 'password') {
          if (showPassword) {
            controlProps.type = 'text';
          }

          control = (
            <>
              <input {...controlProps} />
              {/* a class has no hooks, so the words come through the render prop */}
              <Translation>
                {t => (
                  <button
                    type="button"
                    className="icon-button field__eye"
                    onClick={this.passwordHandleClick}
                    aria-label={t(showPassword ? 'form.hidePassword' : 'form.showPassword')}
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </button>
                )}
              </Translation>
            </>
          );
        }
        else {
          control = <input {...controlProps} />;
        }
      }
    }

    let errorText = null;

    if (shown) {
      errorText = (
        <p className="field__hint" id={hintId}>
          {error}
        </p>
      );
    }

    // the label holds the label and nothing else. it used to wrap the whole field, and a label's
    // text is the control's name — so a screen reader announced a password field as "Password
    // No account has this address Show password", and a <div> and a <p> sat where html allows
    // only phrasing content
    return (
      <div className={classNames('field', className)}>
        {label && (
          <label className="field__label" htmlFor={id}>
            {label}
          </label>
        )}
        <div className={fieldClass}>
          {control}
          {loader && <SaveLoader show={submitting} />}
          {errorText}
        </div>
      </div>
    );
  }
}

export default RenderField;
