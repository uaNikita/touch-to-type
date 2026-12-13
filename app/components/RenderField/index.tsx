import { Component } from 'react';
import type { InputHTMLAttributes, MouseEvent, ReactNode } from 'react';
import classNames from 'classnames';
import { Translation } from 'react-i18next';

import type { FieldInput, FieldMeta } from 'components/Form/types';
import { Eye, EyeOff } from 'lucide-react';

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
    let control;

    if (type === 'select') {
      control = (
        <select className="field__control field__control_select" {...input} id={id}>
          {children}
        </select>
      );
    }
    else {
      const controlProps: InputHTMLAttributes<HTMLElement> & FieldInput = {
        ...input,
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

    if (showHint || showError) {
      errorText = (
        <p className="field__hint">
          {error}
        </p>
      );
    }

    return (
      <label className={classNames('field', className)} htmlFor={id}>
        {label && (
          <span className="field__label">
            {label}
          </span>
        )}
        <div className={fieldClass}>
          {control}
          {loader && <SaveLoader show={submitting} />}
          {errorText}
        </div>
      </label>
    );
  }
}

export default RenderField;
