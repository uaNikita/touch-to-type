import React, { Component } from 'react';
import Field from 'Blocks/Form/Field';
import { DayPicker } from 'react-day-picker';
import { format, startOfDay } from 'date-fns';
import classNames from 'classnames';

import { closestEl } from 'Utils';

import RenderField from 'Blocks/RenderField/component';

import styles from './day-picker-field.module.styl';

class Block extends Component {
  state = {
    day: undefined,
    show: false,
    error: false,
  };

  componentDidMount() {
    document.addEventListener('click', this.closeIfNeeded);
  }

  componentWillUnmount() {
    document.removeEventListener('click', this.closeIfNeeded);
  }

  closeIfNeeded = e => {
    const {
      props: {
        name,
      },
    } = this;

    if (!closestEl(e.target, `.daypicker_${name}`)) {
      this.setState({
        show: false,
      });
    }
  };

  handleFocus = () => (
    this.setState({
      show: true,
    })
  );

  // day-picker hands back undefined when the already-selected day is clicked again.
  // everything downstream wants a real Date: StatisticPage filters on `.getTime`
  // and day-picker's own `selected` compares Dates
  handleDayClick = selectedDay => {
    const {
      props: {
        name,
        setValue,
        onChange,
      },
    } = this;

    const day = selectedDay ? startOfDay(selectedDay) : undefined;

    setValue(name, day ? format(day, 'yyyy-MM-dd') : '');

    onChange(day);

    this.setState({
      show: false,
      day,
    });
  };

  handleChange = (e, value) => {
    const {
      props: {
        onChange,
      },
    } = this;

    // the field is normalized as it is typed, so it spends most of its life as a
    // partial date that Date() cannot parse — pass undefined rather than NaN time
    const parsed = new Date(value);
    const day = Number.isNaN(parsed.getTime()) ? undefined : parsed;

    onChange(day);

    this.setState({ day });
  };

  // RenderField calls this from componentDidUpdate, so setting state unconditionally
  // would re-render it and be called straight back. redux-form's connected field used to
  // absorb that; nothing does now, so the write has to be guarded
  handleUpdate = (input, meta) => {
    const error = Boolean(meta.submitFailed || (meta.error && input.value && meta.touched));

    this.setState(prevState => (prevState.error === error ? null : { error }));
  }

  render() {
    const {
      props,
      state: {
        day,
        show,
        error,
      },
    } = this;

    const overlayClassName = classNames(styles.overlay, {
      [styles['overlay_input-error']]: error,
    });

    return (
      <div className={classNames(`daypicker_${props.name}`, styles.daypicker)}>
        <Field
          {...props}
          component={RenderField}
          placeholder="YYYY-MM-DD"
          onFocus={this.handleFocus}
          onChange={this.handleChange}
          onUpdate={this.handleUpdate}
          normalize={value => {
            let formattedDate = value.replace(/\D/g, '');

            if (formattedDate.length > 4 && formattedDate.length <= 6) {
              formattedDate = `${formattedDate.slice(0, 4)}-${formattedDate.slice(4)}`;
            }
            else if (formattedDate.length > 6) {
              formattedDate = `${formattedDate.slice(0, 4)}-${formattedDate.slice(4, 6)}-${formattedDate.slice(6, 8)}`;
            }

            return formattedDate;
          }}
        />

        {show && (
          <div className={overlayClassName}>
            {/* the popup chrome used to come from DayPickerInput's stylesheet, which
                v10 dropped along with the component */}
            <div className={styles.popup}>
              <DayPicker
                mode="single"
                selected={day}
                defaultMonth={day}
                onSelect={this.handleDayClick}
              />
            </div>
          </div>
        )}
      </div>
    );
  }
}

export default Block;
