import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { keyboards, languageOf } from 'constants/languages';
import { LANGUAGE_NAMES } from 'constants/languages/types';

import { radioKeyDown, tabIndexOf } from 'components/Segmented/radioGroup';

import styles from './layout-picker.module.scss';

import type { KeyboardName, LanguageName } from 'constants/languages/types';

interface LayoutPickerProps {
  value: KeyboardName;
  onChange: (keyboard: KeyboardName) => void;
}

// the language and its layouts on one track, the language first as what the layouts belong
// to. the language is a select because there will be more of them than a row of buttons holds;
// the layouts stay buttons, since a language has two or three. what is stored is still the
// layout alone: the language is read off it, and choosing another language picks its first
// layout, the one most people on it type with
const LayoutPicker = ({ value, onChange }: LayoutPickerProps) => {
  const { t } = useTranslation();

  const language = languageOf(value);

  const firstLayout = (name: LanguageName) => (
    keyboards.find(layout => layout.language === name)!.name
  );

  const layouts = keyboards
    .filter(layout => layout.language === language)
    .map(({ name }) => name);

  const onRadioKey = radioKeyDown(layouts, onChange);

  return (
    <span className={styles.root}>
      <span className={styles.language}>
        <select
          className={styles.select}
          aria-label={t('options.layout.language')}
          value={language}
          onChange={event => onChange(firstLayout(event.target.value as LanguageName))}
        >
          {LANGUAGE_NAMES.map(name => (
            <option key={name} value={name}>{t(`options.language.${name}`)}</option>
          ))}
        </select>

        <ChevronDown className={styles.chevron} aria-hidden />
      </span>

      <span
        className={styles.layouts}
        role="radiogroup"
        aria-label={t('options.layout.title')}
      >
        {layouts.map((name, index) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={name === value}
            tabIndex={tabIndexOf(layouts, value, index)}
            onKeyDown={onRadioKey}
            className={styles.option}
            // the layout already on is left alone: a change starts a new lesson
            onClick={() => name !== value && onChange(name)}
          >
            {t(`options.layout.${name}`)}
          </button>
        ))}
      </span>
    </span>
  );
};

export default LayoutPicker;
