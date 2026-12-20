import type { ReactElement } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { keyboards } from 'constants/languages';
import { validateDate } from 'utils/validation';

import Field from 'components/Form/Field';
import useAppForm from 'components/Form/useAppForm';
import RenderField from 'components/RenderField';
import { useLocale } from 'components/useLocale';
import DayPickerField from '../DayPickerField';
import { MODES } from '../rows';

import styles from './filters.module.scss';

// a type alias rather than an interface: react-hook-form constrains its values to
// FieldValues, and only an alias picks up the implicit index signature that needs
type FilterValues = {
  mode: string;
  keyboard: string;
  from: string;
  to: string;
};

// methods rather than properties, so the parameters compare bivariantly. Field hands its
// onChange a value of unknown while the page's handler declares the string it really is,
// and a property would compare the two contravariantly and reject it
interface FiltersProps {
  // the filter is in the page's query string now, so a shared or reloaded url arrives with one
  // and the four fields have to show it rather than start empty
  defaultValues: FilterValues;
  onChangeMode(event: unknown, value: unknown): void;
  onChangeKeyboard(event: unknown, value: unknown): void;
  onChangeFrom(day?: Date): void;
  onChangeTo(day?: Date): void;
}

const validate = (values: FilterValues) => ({
  ...validateDate('from', values.from),
  ...validateDate('to', values.to),
});

// the filters are their own form and only report the four values upwards; the page writes them
// into the url and the charts re-derive from it. nothing here is submitted — validateDate runs
// so a half-typed date shows its format hint
const Filters = (props: FiltersProps) => {
  const {
    defaultValues,
    onChangeMode,
    onChangeKeyboard,
    onChangeFrom,
    onChangeTo,
  } = props;

  const methods = useAppForm<FilterValues>(validate, { defaultValues });
  const { t } = useTranslation();
  const locale = useLocale();

  const withAll = (options: ReactElement[]) => [
    <option key="all" value="">{t('statistic.filters.all')}</option>,
    ...options,
  ];

  // the list the loader filters by, rather than a copy of it — this one still said `text` for
  // the mode that has been called `practice` since the catalogue arrived, so it offered a value
  // no session has ever carried and hid one that every practice run does
  const modesOptions = withAll(MODES.map(name => (
    <option key={name} value={name}>
      {t(`nav.${name}`)}
    </option>
  )));

  // the layout's own name says nothing of its language — QWERTY and ЙЦУКЕН are names, not
  // languages — so a list holding both says both
  const keyboardsOptions = withAll(keyboards.map(({ name, language }) => (
    <option key={name} value={name}>
      {`${t(`options.language.${language}`)} · ${t(`options.layout.${name}`)}`}
    </option>
  )));

  return (
    <FormProvider {...methods}>
      <div className={styles.filters}>
        <Field
          onChange={onChangeMode}
          name="mode"
          component={RenderField}
          type="select"
          label={t('statistic.filters.mode')}
        >
          {modesOptions}
        </Field>

        <Field
          onChange={onChangeKeyboard}
          name="keyboard"
          component={RenderField}
          type="select"
          label={t('statistic.filters.keyboard')}
        >
          {keyboardsOptions}
        </Field>

        <DayPickerField
          name="from"
          label={t('statistic.filters.from')}
          placeholder={t('statistic.filters.datePattern')}
          locale={locale}
          setValue={methods.setValue}
          onChange={onChangeFrom}
        />

        <DayPickerField
          name="to"
          label={t('statistic.filters.to')}
          placeholder={t('statistic.filters.datePattern')}
          locale={locale}
          setValue={methods.setValue}
          onChange={onChangeTo}
        />
      </div>
    </FormProvider>
  );
};

export default Filters;
