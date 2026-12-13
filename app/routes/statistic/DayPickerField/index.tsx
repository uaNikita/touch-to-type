import { Component } from 'react';
import Field from 'components/Form/Field';
import { DayPicker } from 'react-day-picker';
import { enUS, ru } from 'react-day-picker/locale';
import {
  format, isValid, parse, startOfDay,
} from 'date-fns';
import classNames from 'classnames';

import RenderField from 'components/RenderField';
import type { FieldInput, FieldMeta } from 'components/Form/types';
import type { Locale } from 'utils/locale';

import styles from './day-picker-field.module.scss';

// setValue and onChange are methods rather than properties so their parameters compare
// bivariantly: react-hook-form types setValue's first argument as the form's own field
// paths, which a plain `string` here would otherwise be rejected against
// day-picker's own locales rather than date-fns' bare ones: they carry the calendar's labels for
// a screen reader too, and the first day of the week
const PICKER_LOCALES = { en: enUS, ru };

interface DayPickerFieldProps {
  name: string;
  label: string;

  // how the field spells the pattern it wants, which is still yyyy-MM-dd in every language
  placeholder: string;

  locale: Locale;
  setValue(name: string, value: string): void;
  onChange(day?: Date): void;
}

interface DayPickerFieldState {
  day?: Date;
  show: boolean;
  error: boolean;
}

class DayPickerField extends Component<DayPickerFieldProps, DayPickerFieldState> {
  state: DayPickerFieldState = {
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

  closeIfNeeded = (e: MouseEvent) => {
    const {
      props: {
        name,
      },
    } = this;

    if (!(e.target as Element).closest(`.daypicker_${name}`)) {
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
  handleDayClick = (selectedDay: Date | undefined) => {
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

  handleChange = (e: unknown, value: unknown) => {
    const {
      props: {
        onChange,
      },
    } = this;

    // the field is normalized as it is typed, so it spends most of its life as a partial date —
    // which `new Date` was happy to read as one anyway ("2026" is january the first). and a
    // whole one it read as utc midnight, a day early west of greenwich, while a picked day is
    // local. so only the full pattern, parsed in the visitor's own zone
    const typed = String(value ?? '');
    const parsed = parse(typed, 'yyyy-MM-dd', new Date());
    const day = /^\d{4}-\d{2}-\d{2}$/.test(typed) && isValid(parsed) ? parsed : undefined;

    onChange(day);

    this.setState({ day });
  };

  // RenderField calls this from componentDidUpdate, so setting state unconditionally
  // would re-render it and be called straight back. redux-form's connected field used to
  // absorb that; nothing does now, so the write has to be guarded
  handleUpdate = (input: FieldInput, meta: FieldMeta) => {
    const error = Boolean(meta.submitFailed || (meta.error && input.value && meta.touched));

    this.setState(prevState => (prevState.error === error ? null : { error }));
  };

  render() {
    const {
      props: {
        locale,
        ...props
      },
      state: {
        day,
        show,
        error,
      },
    } = this;

    const overlayClassName = classNames(styles.overlay, {
      [styles.inputError]: error,
    });

    return (
      <div className={classNames(`daypicker_${props.name}`, styles.daypicker)}>
        <Field
          {...props}
          component={RenderField}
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
                locale={PICKER_LOCALES[locale]}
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

export default DayPickerField;
