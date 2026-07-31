import React, { Component } from 'react';
import { Field, reduxForm } from 'redux-form/immutable';

import RenderField from 'Blocks/RenderField/component';
import Button from 'Blocks/Button/component';
import { validateField } from 'Utils/validation';

import styles from './add-text.module.styl';

class Block extends Component {
  handleSubmit = values => {
    const {
      processAddText,
      history: {
        push,
      },
    } = this.props;

    const body = values.toJS();

    return processAddText(body)
      .then(() => push('/mode/text'));
  };

  render() {
    const {
      props: {
        handleSubmit,
        invalid,
        submitting,
      },
    } = this;

    return (
      <form onSubmit={handleSubmit(this.handleSubmit)}>
        <Field
          name="text"
          type="textarea"
          placeholder="Text"
          className={styles.text}
          component={RenderField}
        />

        <div className={styles.actions}>
          <Button
            type="submit"
            className="button"
            disabled={invalid}
            isLoader={submitting}
          >
            Add text
          </Button>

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
        </div>
      </form>
    );
  }
}

const validate = values => ({
  ...validateField('text', values.get('text')),
});

export default reduxForm({
  form: 'add-text',
  validate,
})(Block);
